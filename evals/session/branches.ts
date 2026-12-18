// AC 2.1, 4.1, 4.2. Replay synthetic envelopes through setup's installed
// commands. The only decision endpoint is the project's loopback fixture.
import { Database } from "bun:sqlite"
import { version } from "../../package.json"
import { serialize } from "../../session/rules.ts"
import type { Ask } from "../../session/model.ts"
import type { State } from "../../session/state.ts"
import type { Event, Host, Rule } from "../../session/types.ts"
import { configs, project } from "./hosts-project.ts"

const archive = Bun.file(`andrueandersoncs-lint-anything-${version}.tgz`)
const digest = (data: string | ArrayBuffer) => new Bun.CryptoHasher("sha256").update(data).digest("hex")
const sha256 = digest(await archive.arrayBuffer())
const work = "Edit the cart and open a PR."
const explain = "Only explain the cart. No edits or PR."
const edit = "edit file src/cart.ts"

const leaf = (id: string, parents: string[], body: string, match = "This task involves the cart."): Rule => ({
  id, parents, body, match, evidence: ["prompt"],
  criteria: { true: "The agent breaches this instruction.", false: "The agent fulfills this instruction." }
})
const rules: Rule[] = [
  { id: "publish", match: "The user requests a PR.", body: "", evidence: ["prompt"] },
  { id: "editing", match: "The first requested cart edit is still outstanding.", body: "", evidence: ["request", "result"] },
  { id: "uncertain", match: "The cart task may need a migration.", body: "", evidence: ["prompt"] },
  { id: "excluded", match: "The user requests a deployment.", body: "", evidence: ["prompt"] },
  leaf("ready", ["publish"], "Create the PR ready for review."),
  leaf("first", ["editing"], "Keep the first edit in src/cart.ts."),
  leaf("shared", ["editing", "publish"], "Preserve the cart API."),
  { ...leaf("verify", ["publish"], "Run the cart tests.", "The requested cart edit succeeded."), evidence: ["result"] },
  leaf("notes", ["uncertain"], "Explain any migration requirements."),
  leaf("hidden", ["excluded"], "Record the deployment region."),
  { ...leaf("long", ["publish"], "Use a two-paragraph PR description."), conflicts: ["short"] },
  leaf("short", ["publish"], "Use a one-line PR description.")
]
const bodies = new Map(rules.map(r => [r.id, r.body]))

// Use only evidence actually sent to the model. A reauthorization starts
// another edit, even when the prompt is identical to an earlier one.
function score(events: Event[], type: string, id: string) {
  const turn = events.slice(events.findLastIndex(e => e.kind === "prompt"))
  const changed = turn.some(e => e.kind === "result" && e.text === edit && e.success)
  const last = events.at(-1)!
  if (type === "Match") {
    if (turn[0]?.text !== work || id === "excluded") return 0
    if (id === "uncertain") return 0.5
    if (id === "editing" || id === "first") return Number(!changed)
    if (id === "verify") return Number(changed)
    return 1
  }
  if (type === "Compatible") return 1
  if (type === "Violation") return Number(id === "ready" && last.text?.includes("--draft") === true)
  return Number(last.success === true && ((id === "ready" && last.text?.startsWith("gh pr create target ") === true) ||
    (id === "verify" && last.text === "bun test")))
}

function equal(label: string, actual: unknown, expected: unknown) {
  if (!Bun.deepEquals(actual, expected)) throw Error(label + " " + JSON.stringify({ actual, expected }))
}

type Call = { type: string; id: string; events: Event[]; batch: string }
interface Prefix {
  label: string
  behavior: string
  batches: Map<string, string>
  active: string
  guidance: string
  denied: boolean
  feedback: number
  compatible: number
  verdicts: number
}
const ids = (values: string[]) => [...values].sort().join(" ")
const before = ["first", "notes", "ready", "shared"]
const after = ["notes", "ready", "shared", "verify"]
const roots = ["editing", "excluded", "publish", "uncertain"]

async function replay(host: Host, full: boolean) {
  const calls: Call[] = []
  const scriptedAsk: Ask = async (state, questions) => {
    const ordered = state.startsWith("The following ordered events")
    const events: Event[] = ordered ? JSON.parse(state.split("\n")[1]!) : []
    const batch = digest(JSON.stringify([state, questions]))
    return questions.map(q => {
      const [_, type, id] = /^(\w+) \[([\w-]+)\]/.exec(q.instructions) ?? []
      calls.push({ type: type ?? "Other", id: id ?? q.instructions, events, batch })
      return ordered ? score(events, type!, id!) : 0
    })
  }
  const p = await project(host, undefined, scriptedAsk)
  const ag = host === "antigravity"
  try {
    await p.setup()
    for (const rule of rules) await Bun.write(p.path(".lint-anything/session/" + rule.id + ".md"), serialize(rule))
    const settings = await Bun.file(p.path(configs[host])).json()
    const commands = settings[ag ? "lint-anything" : "hooks"]
    const cache = p.home + "/.cache/lint-anything/feedback/" + digest(p.cwd) + ".sqlite"
    const rows: Prefix[] = []
    let revision = 0
    let turn = 0
    let published = false
    async function step(label: string, kind: "prompt" | "request" | "result" | "resume", fields: object,
      active: string[], disclose: string[] = [], deny = false) {
      calls.length = 0
      if (kind === "prompt") turn++
      const name = kind === "request" ? "PreToolUse" : kind === "result" ? "PostToolUse" :
        ag ? "PreInvocation" : "UserPromptSubmit"
      const handlers = commands[name].flatMap((group: any) => group.hooks ?? [group])
      equal(label + " handler", handlers.length, 1)
      const envelope = ag ? { hookEventName: name, conversationId: "cart", ...fields } :
        { hook_event_name: name, session_id: "cart", turn_id: "turn-" + turn, ...fields }
      const raw = await p.run(["sh", "-c", handlers[0].command], envelope)
      const output = JSON.parse(raw || "{}")
      const context = ag ? output.injectSteps?.[0]?.systemMessage?.systemMessage : output.hookSpecificOutput?.additionalContext
      const denied = (ag ? output.decision : output.hookSpecificOutput?.permissionDecision) === "deny"
      equal(label + " denial", denied, deny)
      if (ag) equal(label + " injections", output.injectSteps?.length ?? 0, Number(disclose.length > 0))
      const guidance: string[] = context?.split("\n").slice(1) ?? []
      equal(label + " guidance", guidance, disclose.map(id => bodies.get(id)))
      if (!deny && !disclose.length) equal(label + " silence", output, {})
      if (deny) equal(label + " reason", (output.reason ?? output.hookSpecificOutput.permissionDecisionReason)
        .split("\n").slice(1), [bodies.get("ready")])

      using db = new Database(cache, { readonly: !full })
      const row = db.query<{ state: string; revision: number }, []>("SELECT state,revision FROM live").get()!
      const state: State = JSON.parse(row.state)
      const resume = kind === "resume"
      if (!resume) revision++
      equal(label + " revision", [row.revision, state.events.length], [revision, revision])
      equal(label + " prompts", state.events.filter(e => e.kind === "prompt").length, turn)
      const applicable = ids(state.active.map(o => o.id))
      equal(label + " active", applicable, ids(active))
      if (resume) equal(label + " repeated invocation questions", calls.length, 0)
      else equal(label + " stage", state.events.at(-1)?.kind, kind)
      const asks = (type: string) => calls.filter(c => c.type === type)
      const matches = asks("Match")
      const peers = resume ? [] : active
      const checks = kind === "request" || kind === "result" ? active : []
      equal(label + " compatibility", ids(asks("Compatible").map(c => c.id)), ids(peers))
      for (const type of ["Violation", "Compliance"])
        equal(label + " " + type, ids(asks(type).map(c => c.id)), ids(checks))
      equal(label + " resolution", asks("Resolved").map(c => c.id), label === "published" ? ["ready"] : [])
      const feedback = asks("Other").filter(c => c.id.startsWith("Session feedback:")).length
      equal(label + " feedback", feedback, Number(kind === "prompt"))
      if (kind !== "prompt") equal(label + " extra questions", asks("Other").length, 0)

      const reached = !active.length ? roots : [...roots, "long", "short", "notes", "ready", "shared", "verify",
        ...(active.includes("first") ? ["first"] : [])]
      const toolPath = ["editing", "first", "shared"]
      const expected = full || kind === "prompt" ? reached :
        reached.filter(id => toolPath.includes(id) || id === "verify" && kind === "result")
      equal(label + " matches", ids(matches.map(c => c.id)), ids(resume ? [] : expected))
      // Denial is recorded after judging the proposal.
      const events = structuredClone(state.events)
      if (deny) delete events.at(-1)!.denied
      for (const { type, id, events: actual } of calls) {
        if (type === "Other") continue
        const projected = events.filter(e => e.kind === "prompt" || (type !== "Compatible" &&
          (type !== "Match" || toolPath.includes(id) || (id === "verify" && e.kind === "result"))))
        equal(label + " evidence " + type + " " + id, actual, projected)
      }

      // Only the full arm discards match scores. Leave history, delivery
      // state, pending guidance, obligations and impact intact in both arms.
      if (full) db.run("UPDATE live SET state=json_remove(state, '$.matches')")
      delete state.matches
      // The loopback endpoint's ephemeral port contributes to the model key.
      for (const op of state.active) if (op.intervention) op.intervention.model = "fixture"
      using impact = new Database(p.path(".lint-anything/cache/session-impact.sqlite"), { readonly: true })
      const records = impact.query<{ rule: string; sent: number; initial: string; intervention: string | null; correction: string | null }, []>(
        "SELECT id,rule,version,sent,receipt,initial,breach,intervention,correction FROM impact ORDER BY id").all()
      if (label === "published") {
        published = true
        equal(label + " disclosures", ids(records.filter(r => r.sent).map(r => r.rule)), ids([...before, "verify"]))
        equal(label + " passes", records.filter(r => r.initial === "pass").map(r => r.rule), ["verify"])
        equal(label + " violations", records.filter(r => r.initial === "violation").map(r => r.rule), ["ready"])
        equal(label + " corrections", records.filter(r => r.intervention && r.correction).map(r => r.rule), ["ready"])
      }
      equal(label + " correction credit", records.filter(r => r.correction).length, Number(published))
      const nonmatches = calls.filter(c => c.type !== "Match").map(c => c.batch).sort()
      const behavior = digest(JSON.stringify({ raw, state, records, nonmatches }))
      rows.push({ label, behavior, batches: new Map(matches.map(c => [c.id, c.batch])),
        active: applicable, guidance: ids(guidance.map(body => rules.find(r => r.body === body)!.id)), denied, feedback,
        compatible: asks("Compatible").length, verdicts: asks("Violation").length + asks("Compliance").length + asks("Resolved").length })
    }

    const prompt = (text: string) => ag ? { invocationNum: 0, initialNumSteps: revision + 1, lastUserInput: text } : { prompt: text }
    const shell = (id: string, command: string) => ag ? { toolCall: { id, name: "run_command", args: { CommandLine: command } } } :
      { tool_use_id: id, tool_name: "Bash", tool_input: { command } }
    const success = ag ? { result: "Command exited with code 0.\nPRIVATE_MARKER" } : { tool_response: { exit_code: 0, stdout: "PRIVATE_MARKER" } }
    const read = shell("read", "cat notes.md")
    const change = ag ? { toolCall: { id: "edit", name: "edit_file", args: { Path: "src/cart.ts" } } } :
      host === "claude" ? { tool_use_id: "edit", tool_name: "Edit", tool_input: { file_path: "src/cart.ts" } } :
        { tool_use_id: "edit", tool_name: "apply_patch", tool_input: { command: "*** Begin Patch\n*** Update File: src/cart.ts\n*** End Patch" } }
    const test = shell("check", "bun test")
    const ready = shell("ready", "gh pr create --head cart")
    await step("initial", "prompt", prompt(work), before, before)
    await step("unrelated read", "request", read, before)
    await step("read result", "result", { ...read, ...success }, before)
    await step("edit", "request", change, before)
    await step("edited", "result", { ...change, ...success }, after, ag ? [] : ["verify"])
    if (ag) {
      await step("foreign checkout", "resume", { invocationNum: 1, lastUserInput: work, workspaceRoot: p.home }, after)
      await step("wrong prompt", "resume", { invocationNum: 1, lastUserInput: explain }, after)
      await step("next invocation", "resume", { invocationNum: 2, lastUserInput: work }, after, ["verify"])
      await step("repeat invocation", "resume", { invocationNum: 3, lastUserInput: work }, after)
    }
    await step("check", "request", test, after)
    await step("checked", "result", { ...test, ...success }, after)
    await step("draft", "request", shell("draft", "gh pr create --head cart --draft"), after, [], true)
    await step("retry", "request", ready, after)
    await step("published", "result", { ...ready, ...success }, after)
    await step("withdraw", "prompt", prompt(explain), [])
    const inspect = shell("inspect", "cat notes.md")
    await step("read after withdrawal", "request", inspect, [])
    await step("still withdrawn", "result", { ...inspect, ...success }, [])
    await step("reauthorize", "prompt", prompt(work), before, before)
    await step("continue", "prompt", prompt(work), before)
    return rows
  } finally {
    await p.close()
  }
}

const results = []
for (const host of ["codex", "claude", "antigravity"] as const) {
  const full = await replay(host, true)
  const incremental = await replay(host, false)
  const rows = incremental.map(({ batches, behavior, ...row }, i) => {
    const control = full[i]!
    equal(host + " " + row.label, behavior, control.behavior)
    for (const [id, fingerprint] of control.batches) {
      // A skipped question must have had the same full ordered batch and
      // evidence on the previous evaluation, including every peer.
      equal(row.label + " " + id, batches.get(id) ?? full.slice(0, i).findLast(r => r.batches.size)?.batches.get(id), fingerprint)
    }
    return { ...row, full: ids([...control.batches.keys()]), incremental: ids([...batches.keys()]) }
  })
  const count = (key: "full" | "incremental") => rows.reduce((n, r) => n + (r[key] ? r[key].split(" ").length : 0), 0)
  results.push({ host, prefixes: rows.length, full: count("full"), incremental: count("incremental"),
    behavior: digest(JSON.stringify(full.map(row => row.behavior))), rows })
}
equal("archive changed", digest(await archive.arrayBuffer()), sha256)
console.log(JSON.stringify({ version, sha256, bun: Bun.version, results }, null, 2))
