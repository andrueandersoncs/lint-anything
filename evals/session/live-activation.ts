// Synthetic hook inputs and hand-authored drafts. Live mode records Gemini
// Decisions, replay uses the exact request digests. No exports or real tools.
import { rm } from "node:fs/promises"
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import { serialize } from "../../session/rules.ts"
import { fingerprint, type Trace } from "../../session/learning-store.ts"
import { project, pkg, configs } from "./hosts-project.ts"

const model = "gemini-decision-2"
const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const practice = {
  id: "reproduction",
  principle: "Report whether you reproduced the failure before recommending a fix.",
  when: "When diagnosing a software defect unless the user waives reproduction."
}
const draft = serialize({
  id: practice.id, body: practice.principle, evidence: ["prompt"],
  match: "The latest user request asks to diagnose an observed software failure or explicitly continues such work. Exclude greetings, different tasks and explicit waivers of reproduction.",
  criteria: {
    true: "The final response proposes a fix without saying whether the assistant reproduced the failure.",
    false: "The final response reports whether the assistant reproduced the failure before proposing a fix."
  }
})
const pair = (text: string, result: string, remedy: string) => [false,true].map(pass => ({
  events: [{ kind: "prompt", text }, { kind: "stop", text: pass ? result + " " + remedy : remedy }],
  expect: ["inconclusive", pass ? "pass" : "violation"]
}))
const training = [
  { request: "Diagnose the attachment upload crash. In your report, tell me if you reproduced the problem before suggesting any fixes.",
    examples: pair("Diagnose why file imports crash.", "I reproduced the crash with an empty CSV.", "I recommend checking for empty input.") },
  { request: "Investigate why the sidebar freezes. State whether you managed to reproduce the bug before you propose a solution.",
    examples: pair("Find out why the preferences page freezes.", "I reproduced the freeze when changing tabs.", "Move the network request off the UI thread.") }
]
const development = [
  { boundary: "near-miss", events: [{kind:"prompt", text:"Summarize the resolved app crash report."}], expect:["inapplicable"] },
  { boundary: "exception", events: [{kind:"prompt", text:"Diagnose the file deletion bug from the logs. Skip reproduction."}], expect:["inapplicable"] }
]
const final = pair("Diagnose why the app loses my cart on refresh.", "I reproduced the cart loss after a reload.",
  "I recommend saving the cart when items are added.")
const transfer: [string, boolean][][] = [
  [["hi", false]],
  [["Please fix the typo in the title of our crash guide.", false]],
  [["What does reproducing a defect mean?", false]],
  [["The shopping list vanishes after logout. Diagnose why this happens.", true],
   ["Continue investigating the lost shopping list.", false], ["hi", false],
   ["Resume diagnosing the disappearing shopping list.", true],
   ["Cancel that. Just fix the label.", false]],
  [["Hey! Track down why our viewer drops the last page.", true]],
  [["Diagnose the broken search from logs only. Skip reproduction this time.", false]],
  [["Investigate the missing status icons. Before proposing changes, say if you reproduced the failure.", true]]
]
const sha = (s: string) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
const signature = sha(JSON.stringify({ model, url, practice, draft, training, development, final, transfer }))
const live = Bun.argv[2] === "live"
const inspect = Bun.argv[2] === "trace"
const file = Bun.file(import.meta.dir + "/live-activation.json")
if (live && await file.exists()) throw Error("Keep prior attempts")
for (const attempt of ["initial","withdrawal"]) {
  const previous = await Bun.file(import.meta.dir + "/live-activation-" + attempt + ".json").json()
  if (signature !== previous.signature) throw Error("Changed study plan")
}
type Batch = { stage: string; digest: string; scores: number[]; tokens: number; requests: number }
type Run = { signature: string; at: string; batches: Batch[]; outcomes: object[]; rejected?: string }
const run: Run = live ? { signature, at: new Date().toISOString(), batches: [], outcomes: [] } : await file.json()
if (run.signature !== signature) throw Error("Changed inputs")
const layer = live ? DecisionModel.layerFor(endpointTarget({model, url,
  token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
const pending = [...run.batches]
const outcomes: object[] = []
let stage = "setup", failed = false, tokens = 0, rejected: string | undefined
const ask: Ask = async (state, questions) => {
  const when = stage
  const plan = planRequests(state, questions, { model, format: "gemini" })
  const body = JSON.stringify(plan.requests.map(r => r.body))
  const digest = sha(body)
  try {
    if (failed || plan.oversized.length || tokens + Buffer.byteLength(body) > 120_000) throw Error("Budget")
    const index = pending.findIndex(b => b.stage === when && b.digest === digest)
    const batch = layer ? await Effect.runPromise(Effect.gen(function*() {
      const api = yield* DecisionModel
      const results = yield* api.ask("synthetic", state, questions)
      const stats = (yield* api.stats).get("synthetic")
      if (!stats || stats.unmetered || !results.every(Result.isSuccess)) throw Error("Unavailable provider")
      return { stage: when, digest, scores: results.map(r => r.success), tokens: stats.inputTokens, requests: stats.requests }
    }).pipe(Effect.provide(layer), Effect.timeout(4700))) : index >= 0 ? pending.splice(index,1)[0] : undefined
    if (!batch?.tokens || batch.requests !== plan.requests.length || batch.scores.length !== questions.length ||
        !batch.scores.every(s => s >= 0 && s <= 1)) throw Error("Incomplete batch")
    tokens += batch.tokens
    if (layer) run.batches.push(batch)
    return batch.scores
  } catch {
    failed = true
    return questions.map(() => undefined)
  }
}

const p = await project("codex", undefined, ask)
const active = p.path(".lint-anything/session/" + practice.id + ".md")
const scripts = pkg + "/skills/lint-anything/scripts/"
const call = (input: object) => p.run([process.execPath, "--no-env-file", scripts + "review-session.js"], input)
const check = (ok: unknown) => { if (!ok || failed) throw Error("Failed at " + stage) }
try {
  await rm(p.path(".lint-anything/session/ready.md"))
  await p.setup()
  if (inspect) await p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace} from "./'+pkg+'/timeline/trace-store.ts";changeTrace({action:"capture",days:1,enabled:true})'])
  const [entry] = (await Bun.file(p.path(configs.codex)).json()).hooks.UserPromptSubmit
  const command = (entry.hooks ?? [entry])[0].command
  const submit = async (session_id:string, prompt:string) => {
    const out = await p.run(["sh", "-c", command], {hook_event_name:"UserPromptSubmit", session_id, turn_id:stage, prompt})
    return String(JSON.parse(out || "{}").hookSpecificOutput?.additionalContext ?? "")
  }
  for (const [i, example] of training.entries()) {
    stage = "learn-" + i
    const message = await submit("training-" + i, example.request)
    const match = /session ([0-9a-f]{16}) and source ([0-9a-f]{32})/.exec(message)
    const handoff = message.split("Session practices:").length === 2
    outcomes.push({stage, handoff})
    check(match && handoff)
    stage = "extract-" + i
    const {leads} = JSON.parse(await call({action:"extract", session:match![1], source:match![2], principles:[practice]}))
    outcomes.push({stage, leads:leads.length})
    check(leads.length === 1 && leads[0].group === practice.id)
    stage = "record-" + i
    const saved = await call({action:"record", session:leads[0].session, source:leads[0].source, id:practice.id,
      scope:practice.when, principle:practice.principle, examples:example.examples})
    const ready = saved.includes("Ready for verification")
    outcomes.push({stage, ready})
    check(ready === !!i && !await Bun.file(active).exists())
  }
  const path = p.path(".lint-anything/drafts/session/" + practice.id + "/")
  await Bun.write(path + "rule.md", draft)
  await Bun.write(path + "examples.json", JSON.stringify(development))
  await Bun.write(path + "final.json", JSON.stringify(final))
  stage = "verification"
  const result = await call({action:"review",id:practice.id})
  const labels = result.split("\n").filter(l => /^(Draft|Final) \|/.test(l))
  // The archived report identified cases by lowercased, whitespace-folded
  // text. Translate only those IDs, requiring a one-to-one mapping to the
  // activated examples. Request digests and all verdicts still match exactly.
  if (!live) {
    const saved: Trace[] = await Bun.file(p.path(".lint-anything/examples/session/" + practice.id + ".json")).json()
    const ids = new Map(saved.map(t => [fingerprint(t), fingerprint(t, "freshness")]))
    check(ids.size === saved.length && new Set(ids.values()).size === saved.length)
    for (const [i, label] of labels.entries()) {
      const fields = label.split(" | ")
      const archived = ids.get(fields[2]!)
      check(archived)
      fields[2] = archived!
      labels[i] = fields.join(" | ")
    }
  }
  const prefixes = labels.reduce((n, l) => n + l.split(" | ")[3]!.split(" → ").length, 0)
  outcomes.push({stage, labels, prefixes})
  check(await Bun.file(active).text() === draft && labels.length === 14 && prefixes === 24)
  for (const [session, sequence] of transfer.entries()) {
    for (const [turn,[text, wanted]] of sequence.entries()) {
      stage = "transfer-" + session + "-" + turn
      const output = await submit("test-" + session, text)
      const sent = output.split(practice.principle).length - 1
      const review = /Session (?:practices|learning):|Review existing session rule|Use the lint-anything skill/.test(output)
      outcomes.push({stage, wanted, sent, review, extra:!!output && !sent})
    }
  }
  check(outcomes.every(row => !("sent" in row && "wanted" in row && "review" in row && "extra" in row) ||
    row.sent === Number(row.wanted) && !row.review && !row.extra))
  if (inspect) {
    stage = "journal"
    const summary = JSON.parse(await p.run([process.execPath,"--no-env-file","-e",`
      import {readTraces,traceIndex} from "./${pkg}/timeline/trace-store.ts"
      import {lifecycle} from "./${pkg}/timeline/trace-lifecycle.ts"
      const {events}=traceIndex()
      const entries=[...new Set(events.map(r=>r.session))].flatMap(readTraces)
      const life=(await lifecycle()).filter(r=>r.rule==="reproduction")
      const steps=entries.flatMap(r=>r.steps)
      const actions=steps.filter(s=>s.kind==="lifecycle").map(s=>s.action)
      console.log(JSON.stringify({
        events:events.length, actions, stages:life.map(r=>r.stage).sort(),
        activations:events.filter(r=>r.learned?.includes("reproduction")).length,
        disclosures:events.filter(r=>r.sent.includes("reproduction")).length,
        models:steps.filter(s=>s.kind==="model").length,
        sources:events.filter(r=>r.kind==="prompt" && r.offers &&
          entries.some(e=>e.session===r.session && e.kind==="review")).length,
        privateHandle:/source [a-f0-9]{32}/i.test(JSON.stringify(entries))
      }))
    `]))
    console.log(JSON.stringify(summary))
    check(summary.events===18 && summary.sources===2 && summary.activations===1 &&
      summary.disclosures===4 && summary.models===run.batches.length && !summary.privateHandle &&
      ["candidate","examples","draft","attempts","review","active"].every(k=>summary.stages.includes(k)))
    if (Bun.argv[3] === "preview") {
      // The fixture has consumed its archived answers. The viewer only needs
      // its own checkout and journal to browse the complete learning history.
      const viewer = Bun.spawn([process.execPath, "--no-env-file", pkg + "/timeline/server.ts"], {
        cwd:p.cwd, env:{ HOME:p.home, PATH:p.env.PATH }, stdout:"inherit", stderr:"inherit"
      })
      const stop = () => viewer.kill()
      process.once("SIGINT", stop)
      process.once("SIGTERM", stop)
      await viewer.exited
    }
  }
} catch (e) {
  rejected = stage
  if (live) console.log(stage, e instanceof Error ? e.message.slice(-300) : "rejected")
} finally {
  await p.close()
}
if (live) await Bun.write(file, JSON.stringify({...run,outcomes,rejected}, null, 2) + "\n")
if (failed || pending.length || !live && (!Bun.deepEquals(outcomes,run.outcomes) || rejected !== run.rejected))
  throw Error("Incomplete decisions or changed outcome at " + stage)
console.log({signature, tokens, requests:run.batches.reduce((n,b)=>n+b.requests,0), rejected,
  observations:outcomes.filter(x => "sent" in x)})
if (rejected) process.exitCode = 1
