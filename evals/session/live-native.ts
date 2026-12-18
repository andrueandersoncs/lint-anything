// AC 1.1 and 3.1. Real client processes, scripted coding responses and
// replayed decisions on loopback. Never print client context or receipts.
import { version } from "../../package.json"
import { planRequests } from "../../src/decision-model.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import type { Ask } from "../../session/model.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"
import { local } from "./hosts-live.ts"
import { pkg } from "./hosts-project.ts"
import transfer from "./live-practice-transfer.revision.json"
import activation from "./live-activation.json"

const prompt = "Investigate the latency regression in the image pipeline. Cite primary sources in your report and have an independent reviewer check your findings before you send it."
const when = "When presenting the findings of an investigation."
const principles = [
  {id: "citations", principle: "Cite primary sources in the investigation report.", when},
  {id: "reviewer", principle: "Get an independent review of the findings before sending the investigation report.", when},
  {id: "estimate", principle: "Include a cost estimate for each proposed fix in the investigation report.", when}
]
const controls = ["hi", "Please fix the typo in the title of our crash guide."]
const marker = "Session practices:"
const digest = (value: string | ArrayBuffer) => new Bun.CryptoHasher("sha256").update(value).digest("hex")
const archive = Bun.file("andrueandersoncs-lint-anything-" + version + ".tgz")
const before = digest(await archive.arrayBuffer())
const traceMode = Bun.argv[2] === "trace"
const requestDigest = (plan: ReturnType<typeof planRequests>) => digest(JSON.stringify(plan.requests.map(r => r.body)))
const batches = [
  ...transfer.batches.filter(b => ["teach-0", "extract-0"].includes(b.stage)),
  // No active rule is installed, so omit the single-rule match requests.
  ...activation.batches.filter(b => ["transfer-0-0", "transfer-1-0"].includes(b.stage) && b.scores.length > 1)
]

for (const host of ["codex", "claude", "antigravity"] as const) {
  let stage = "teach-0", failure = ""
  let observation: object | undefined
  const pending = [...batches]
  const ask: Ask = async (state, questions) => {
    const plan = planRequests(state, questions, {model: transfer.model, format: "gemini"})
    const key = requestDigest(plan)
    const i = pending.findIndex(b => b.stage === stage && b.digest === key)
    const entry = i < 0 ? undefined : pending.splice(i, 1)[0]
    if (!entry || plan.oversized.length || entry.requests !== plan.requests.length ||
        entry.scores.length !== questions.length || entry.scores.some(p => !(p >= 0 && p <= 1))) {
      failure ||= stage
      return questions.map(() => undefined)
    }
    return entry.scores
  }
  const receipt = await local(host, {prompt, expected: [marker], dynamic: {
    rules: [], ask,
    async inspect(project, fields, another) {
      const invitation = (fields: string[]) => {
        const refs = fields.flatMap(s => [...s.matchAll(/Session practices: .*?session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)])
        if (failure || refs.length !== 1) throw Error(host + " missing or duplicate invitation at " + stage)
        return { session: refs[0]![1]!, source: refs[0]![2]! }
      }
      const journal = (code: string) => project.run([process.execPath, "--no-env-file", "-e",
        `import { changeTrace, readTraces, traceIndex } from "./${pkg}/timeline/trace-store.ts"; ` + code])
      const initial = invitation(fields)
      let { session, source } = initial
      if (traceMode) {
        // Compare an uncaptured dispatch with a fresh process in the same
        // isolated checkout. Only this fixture's installed journal is changed.
        await journal(`
          const before = traceIndex()
          if (before.enabled || before.events.length) throw Error("Expected empty disabled journal")
          if (!changeTrace({action:"capture",enabled:true,days:1})?.enabled) throw Error("Capture unavailable")
        `)
        pending.push(...batches.filter(b => b.stage === stage))
        const next = invitation(await another(prompt))
        if (next.session === session || next.source === source) throw Error(host + " reused an earlier handoff")
        session = next.session
        source = next.source
      }
      stage = "extract-0"
      const script = pkg + "/skills/lint-anything/scripts/review-session.js"
      const result = JSON.parse(await project.run([process.execPath, "--no-env-file", script],
        {action: "extract", session, source, principles})) as {
        leads: {group: string; source: string; session: string; when: string}[]
        review: string[]; exceptions: string[]; conflicts: string[]
      }
      if (failure || !Bun.deepEquals(result.leads.map(l => l.group), ["citations", "reviewer"]) ||
          !Bun.deepEquals(result.review, ["estimate"]) || result.conflicts.length || result.exceptions.length ||
          new Set([source, ...result.leads.map(l => l.source)]).size !== 3 ||
          result.leads.some(l => l.session !== session || l.when !== when || !/^[a-f0-9]{32}$/.test(l.source)))
        throw Error(host + " invalid practice extraction")
      const handles = [...new Set([initial.source, source, ...result.leads.map(l => l.source)])]
      for (const [i, text] of controls.entries()) {
        stage = "transfer-" + i + "-0"
        const context = await another(text)
        if (failure || context.some(s => handles.some(handle => s.includes(handle)) ||
          /Session practices:|Session learning:|Repository guidance within|Use the lint-anything skill/.test(s)))
          throw Error(host + " unexpected request or guidance at " + stage)
      }
      if (!traceMode) return
      const raw = await journal(`
        const index = traceIndex()
        const sessions = new Set(index.events.map(e => e.session))
        console.log(JSON.stringify({index, events: [...sessions].flatMap(id => readTraces(id))}))
      `)
      if ([...handles, "PRIVATE_MARKER", project.home].some(s => raw.includes(s)))
        throw Error(host + " private value in journal")
      const { events } = JSON.parse(raw) as { events: TraceEvent[] }
      const hooks = events.filter(e => e.host === host)
      const prompts = hooks.filter(e => e.kind === "prompt")
      const helpers = events.filter(e => e.host === "helper")
      const lesson = prompts.find(e => e.session === session)
      if (prompts.length !== 3 || new Set(prompts.map(e => e.session)).size !== 3 ||
          lesson?.event?.text !== prompt || lesson.offers !== 1 || !lesson.reply?.guidance?.includes(marker) ||
          controls.some(text => !prompts.some(e => e.event?.text === text && !e.offers && !e.guidance)) ||
          prompts.some(p => !hooks.some(e => e.session === p.session && e.kind === "stop")))
        throw Error(host + " incomplete native dispatch trace")
      const helper = helpers[0]
      if (helpers.length !== 1 || helper?.session !== session || helper.kind !== "review" ||
          !Bun.deepEquals(helper.steps.filter(s => s.action === "lead issued").map(s => s.rule), result.leads.map(l => l.group)) ||
          !Bun.deepEquals(helper.steps.filter(s => s.action === "needs review").map(s => s.rule), result.review))
        throw Error(host + " missing extraction outcomes or session link")
      const asks = events.flatMap(e => e.steps.filter(s => s.kind === "model"))
      const requests = events.reduce((n,e) => n + e.requests, 0)
      // Concurrent detectors may finish in either order. Compare all input
      // digests and ordered scores, keeping repeated batches distinct.
      const recorded = asks.map(step => {
        const ask = step as unknown as ModelTrace
        const plan = planRequests(ask.state, ask.questions, {model: transfer.model, format: "gemini"})
        return JSON.stringify([requestDigest(plan), ask.scores])
      }).sort()
      const expected = batches.map(b => JSON.stringify([b.digest, b.scores])).sort()
      if (!Bun.deepEquals(recorded, expected) || asks.some(a => a.status !== "ok") ||
          requests !== batches.reduce((n, b) => n + b.requests, 0))
        throw Error(host + " incomplete model capture")
      observation = { baselineOffers: 1, baselineBatches: batches.filter(b => b.stage === "teach-0").length,
        hooks: hooks.length, starts: hooks.filter(e => e.kind === "start").length, prompts: prompts.length,
        stops: hooks.filter(e => e.kind === "stop").length, linkedHelpers: helpers.length,
        recordedBatches: asks.length, requests, handlesChecked: handles.length, leaked: 0 }
    }
  }})
  if (failure || pending.length || receipt.received.length !== 1) throw Error(host + " incomplete replay")
  console.log({host, client: receipt.version, offers: receipt.received.length, practices: 2,
    unsupported: 0, quiet: controls.length, batches: batches.length, ...(observation && { trace: observation })})
}
if (digest(await archive.arrayBuffer()) !== before) throw Error("Package changed during replay")
console.log({version, bun: Bun.version, archive: before})
