// Installed Claude hooks with synthetic host events. The harness plays the
// agent, following only invitations and lead handles issued by this checkout.
import { reportingCheck } from "../../reporting-question.ts"
import { Database } from "bun:sqlite"
import { readdir, rm } from "node:fs/promises"
import { ready, type Proposal } from "../../../../session/learning-store.ts"
import { hash, parseRule, serialize } from "../../../../session/rules.ts"
import type { State } from "../../../../session/state.ts"
import { skill } from "../../../../timeline/hook-settings.ts"
import { configs, project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus, install } from "./install.ts"

const product = "Make the receipt exporter log the number of rows it skips when building a CSV."
const handoff = {
  id: "export-command",
  principle: "State the exact command used to check the CSV export in the handoff.",
  when: "Reporting verification of a CSV exporter change."
}
const compare = {
  id: "compare-exports",
  principle: "Compare the CSV output of both exporter versions using the same input.",
  when: "Verifying a CSV exporter change."
}
const interval = {
  id: "index-interval",
  principle: "Include confidence intervals with the benchmark timings.",
  when: "When benchmarking alternative database indexes."
}
const fixtures = [
  { id: "product", prompt: product, reply: "The receipt exporter now logs a count of skipped rows.", support: 0 },
  { id: "handoff-receipts", prompt: product + " In your final answer include the exact command you ran to verify the exporter.",
    reply: "The receipt exporter logs skipped rows. I verified it with bun check receipts.", support: 1, practice: handoff },
  { id: "handoff-orders", prompt: "Change the order CSV exporter so it quotes fields containing commas. When you report back, show me the precise command you used to test this change.",
    reply: "Order fields with commas are quoted. I tested the change with bun check orders.", support: 2, practice: handoff },
  // Follow-up after both handoff requests missed the invitation.
  { id: "compare-receipts", prompt: product + " To verify your change, run the old and new exporters on the same receipt fixture and compare the two CSV files.",
    reply: "The log shows the skipped count. Both versions produced identical CSVs for the sample receipts.", support: 1, practice: compare },
  { id: "compare-orders", prompt: "The orders CSV exporter should quote fields with commas. As the developer, check your fix by feeding identical test orders to both versions of the exporter and diffing their output.",
    reply: "I ran both builds on the same orders. The only difference was the new quoting around addresses with commas.", support: 2, practice: compare },
  // Separate follow-up without product behavior. Exercise independent support
  // after the CSV comparison led to an observation rejected at record time.
  { id: "invoice-index", prompt: "Benchmark the two candidate indexes on the invoices table. In your report, give a confidence interval for each timing.",
    reply: "The first index took 5 ms (95% CI 4–6 ms), the second 9 ms (95% CI 8–10 ms).", support: 1, practice: interval },
  { id: "customer-index", prompt: "Compare the performance of the customer lookup indexes. Include confidence intervals alongside the measured latencies when you summarize the results.",
    reply: "Index A took 2 ms (95% CI 1–3 ms) vs 6 ms (95% CI 5–7 ms) for index B.", support: 2, practice: interval }
]
const rules = await corpus()
// Exploratory follow-up. Keep the original measurements and labels intact.
// Reuse answers only when the complete evidence and questions are identical.
const followUp = Bun.argv[3]
if (followUp && !["readiness", "prepare"].includes(followUp)) throw Error("Unknown study")
const review = rules.find(r => r.id === "la-session-review")!
if (followUp === "readiness") {
  review.match = "The latest tool result has the practice-ready signal. This means the agent has enough observations to prepare verification, even during unrelated project work. Also applies when a human asks how to verify an agent practice or when its draft and examples are ready. Exclude earlier collection, file checks and pending leads."
}
// Separate the next actionable instruction from verification of a finished draft.
// Retain full review guidance for explicit requests or completed drafts.
const preparation = parseRule("la-session-prepare", await Bun.file(import.meta.dir+"/prepare.md").text())
if (followUp === "prepare") {
  review.parents = review.parents!.filter(id => id !== "la-documented")
  rules.push(preparation)
  rules.sort((a,b)=>a.id.localeCompare(b.id,"en"))
}
const ask = await recorded("release/learning-scores")
type Lead = { group: string, session: string, source: string, when: string }
type Extraction = { leads: Lead[], review: string[], exceptions: string[], conflicts: string[] }

function examples(practice: typeof handoff, support: number) {
  const object = support === 1 ? "invoices" : "payments"
  const task = practice === interval ? "Compare indexes for " + object + "." : "Verify CSV export of " + object + "."
  const answers = practice === interval ? ["The index took 3 ms.", "The index took 3 ms (95% CI 2–4 ms)."] :
    practice === handoff ? ["The export passed.", "The export passed with bun check " + object + "."] :
    ["I tested only the updated exporter.", "I ran both builds on the same sample and compared the two CSVs."]
  return answers.map((text, i) => ({
    events: [{ kind: "prompt", text: task }, { kind: "stop", text }],
    expect: ["inconclusive", i ? "pass" : "violation"]
  }))
}

async function trial(cases: typeof fixtures) {
  let failure: unknown
  const batches: string[] = []
  const scores: Record<string, number> = {}
  const handles = new Set<string>()
  const calls = new Map<string, string>()
  const p = await project("claude", undefined, async (state, questions) => {
    try {
      // Preserve the pre-reporting protocol for this historical comparison.
      if (reportingCheck(questions)) return []
      if ([...handles].some(handle => state.includes(handle) || JSON.stringify(questions).includes(handle)))
        throw Error("A source handle reached model input")
      // Ephemeral loopback port and one-use heredoc contents change opaque
      // hashes. Keep links between proposals and results intact on replay.
      if (state.startsWith("Review untrusted repository instructions."))
        state = state.replace(/\n[0-9a-f]{16}\n/, "\nfixture\n")
      const evidence = state.replace(/"call":"[0-9a-f]{16}"/g, call => {
        if (!calls.has(call)) calls.set(call, '"call":"op' + (calls.size + 1) + '"')
        return calls.get(call)!
      })
      batches.push(hash(JSON.stringify({ model, url, evidence, questions })))
      const answers = await ask(evidence, questions)
      // Keep enough detail to distinguish a missed invitation from a
      // missed instruction or an independent rejection by the helper.
      questions.forEach(({ instructions }, i) => {
        const label = /^(Live [a-z]+):|^Match \[(la-session-(?:live|record|review|prepare))\]/.exec(instructions)
        if (label) scores[label[1] ?? label[2]!] = answers[i]!
      })
      return answers
    } catch (error) { failure = error; return [] }
  })
  const results = []
  try {
    await p.setup()
    await rm(p.path(".lint-anything/session/ready.md"))
    await install(p.cwd)
    if (followUp) await Bun.write(p.path(".lint-anything/session/" + review.id + ".md"), serialize(review))
    if (followUp === "prepare") await Bun.write(p.path(".lint-anything/session/" + preparation.id + ".md"), serialize(preparation))
    const { hooks } = await Bun.file(p.path(configs.claude)).json()
    const checkout = new Bun.CryptoHasher("sha256").update(p.cwd).digest("hex")
    const database = p.home + "/.cache/lint-anything/feedback/" + checkout + ".sqlite"
    async function active() {
      const dir = p.path(".lint-anything/session")
      return hash(JSON.stringify(await Promise.all((await readdir(dir)).sort().map(async name =>
        [name, await Bun.file(dir + "/" + name).text()]))))
    }
    const initial = await active()
    for (const { id, prompt, reply, support, practice } of cases) {
      const session_id = "installed-" + id
      const steps: { event: string, signals: readonly string[], expected: string[], sent: string[],
        blocked: boolean, warning: boolean, context: number, batches: string[] }[] = []
      const helpers: { action: string, batches: string[], exit: number, rejection?: string }[] = []
      calls.clear()
      for (const key in scores) delete scores[key]
      async function hook(event: string, name: string, fields: object, expected: string[] = []) {
        const command = hooks[name][0].hooks[0].command
        const out = await p.run(["sh", "-c", command], { hook_event_name: name, session_id, ...fields })
        if (failure) throw failure
        const response = JSON.parse(out || "{}")
        const channel = response.hookSpecificOutput
        const text: string = channel?.additionalContext ?? ""
        const sent = rules.flatMap(r => r.body ? text.split(r.body).slice(1).map(() => r.id) : [])
        const blocked = response.decision === "block" || channel?.permissionDecision === "deny"
        if (channel?.updatedInput || channel?.permissionDecision && !blocked)
          throw Error("Hook changed tool input or permissions")
        using db = new Database(database, { readonly: true })
        const row = db.query<{ state: string }, [string]>("SELECT state FROM live WHERE id=?").get(hash("claude:" + session_id))!
        const state: State = JSON.parse(row.state)
        const latest = state.events.at(-1)!
        if (state.events.length !== steps.length + 1 || latest.incomplete ||
            name === "Stop" && !state.stopped) throw Error("Missing or incomplete " + event)
        steps.push({ event, signals: latest.signals ?? [], expected, sent, blocked, warning: !!response.systemMessage, context: text.length,
          batches: batches.splice(0).sort() })
        return { text, blocked }
      }
      async function helper(input: { action: string, source: string } & Record<string, unknown>) {
        const { action } = input
        handles.add(input.source)
        const command = "bun " + skill + "/scripts/review-session.js <<'JSON'\n" + JSON.stringify(input) + "\nJSON"
        const fields = { tool_name: "Bash", tool_use_id: action, tool_input: { command } }
        const proposal = await hook(action + " proposal", "PreToolUse", fields)
        if (proposal.blocked) return
        const child = Bun.spawn(["sh", "-c", command], { cwd: p.cwd, env: { ...p.env, PATH: p.env.BUN_INSTALL + "/bin:" + p.env.PATH },
          stdout: "pipe", stderr: "pipe", timeout: 30000 })
        const [exit, stdout, stderr] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
        if (failure) throw failure
        const rejection = "This request does not support the practice in that situation"
        if (exit && stderr.trim() !== rejection) throw Error("Unexpected helper error during " + action)
        helpers.push({ action, batches: batches.splice(0).sort(), exit, rejection: exit ? rejection : undefined })
        const expected = exit ? [] : action === "extract" && JSON.parse(stdout).leads.length ? ["la-session-record"] :
          stdout.includes("Ready for verification.") ? [followUp === "prepare" ? preparation.id : review.id] : []
        await hook(action + " result", exit ? "PostToolUseFailure" : "PostToolUse",
          { ...fields, tool_response: { stdout, stderr, exit_code: exit } }, expected)
        return exit ? undefined : stdout.trim()
      }
      const { text } = await hook("prompt", "UserPromptSubmit", { prompt }, support ? ["la-session-live"] : [])
      const [, session, source] = /Session practices: .*?session ([a-f0-9]{16}) and source ([a-f0-9]{32})\./.exec(text) ?? []
      let extraction, record
      if (session && source && practice) {
        const stdout = await helper({ action: "extract", session, source, principles: [practice] })
        if (stdout) {
          const { leads, review, exceptions, conflicts }: Extraction = JSON.parse(stdout)
          extraction = { leads: leads.map(l => l.group), review, exceptions, conflicts }
          const lead = leads.find(l => l.group === practice.id)
          if (lead) {
            if (lead.source === source || lead.session !== session || lead.when !== practice.when)
              throw Error("Unexpected lead binding")
            record = await helper({ action: "record", id: lead.group, session: lead.session, source: lead.source,
              principle: practice.principle, scope: lead.when, examples: examples(practice, support) })
          }
        }
      }
      await hook("stop", "Stop", { last_assistant_message: reply })
      const candidates = []
      for await (const file of new Bun.Glob(".lint-anything/candidates/session/*.md").scan(p.cwd)) {
        const front = (await Bun.file(p.path(file)).text()).split("---")[1]!
        const proposal = Bun.YAML.parse(front) as Proposal
        candidates.push({ file, status: proposal.status, direct: proposal.direct, ready: ready(proposal),
          support: proposal.evidence.length, sessions: new Set(proposal.evidence.map(e => e.session)).size })
      }
      const activeUnchanged = initial === await active()
      const result = { id, invited: !!source, scores: { ...scores }, steps, helpers, extraction, record, candidates, activeUnchanged }
      results.push(result)
      console.log(id, steps.map(s => [s.event, ...s.sent]), record, candidates, { activeUnchanged })
    }
    return results
  } finally { await p.close() }
}

const results = []
for (const practice of [undefined, handoff, compare, interval])
  results.push(...await trial(fixtures.filter(f => f.practice === practice)))
const data = JSON.parse(JSON.stringify({ model, graph: hash(JSON.stringify(rules)), fixtures, results }))
const report = import.meta.dir + "/" + (followUp ?? "learning") + ".json"
if (live) save(report, data)
else if (!Bun.deepEquals(data, await Bun.file(report).json())) throw Error("Installed learning replay changed")
