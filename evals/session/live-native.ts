// AC 1.1 and 3.1. Real client processes, scripted coding responses and
// replayed decisions on loopback. Never print client context or receipts.
import { version } from "../../package.json"
import { planRequests } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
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
const batches = [
  ...transfer.batches.filter(b => ["teach-0", "extract-0"].includes(b.stage)),
  // No active rule is installed, so omit the single-rule match requests.
  ...activation.batches.filter(b => ["transfer-0-0", "transfer-1-0"].includes(b.stage) && b.scores.length > 1)
]

for (const host of ["codex", "claude", "antigravity"] as const) {
  let stage = "teach-0", failure = ""
  const pending = [...batches]
  const ask: Ask = async (state, questions) => {
    const plan = planRequests(state, questions, {model: transfer.model, format: "gemini"})
    const key = digest(JSON.stringify(plan.requests.map(r => r.body)))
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
      const refs = fields.flatMap(s => [...s.matchAll(/Session practices: .*?session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)])
      if (failure || refs.length !== 1) throw Error(host + " missing or duplicate invitation at " + stage)
      const [, session, source] = refs[0]!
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
      for (const [i, text] of controls.entries()) {
        stage = "transfer-" + i + "-0"
        const context = await another(text)
        if (failure || context.some(s => s.includes(source!) ||
          /Session practices:|Session learning:|Repository guidance within|Use the lint-anything skill/.test(s)))
          throw Error(host + " unexpected request or guidance at " + stage)
      }
    }
  }})
  if (failure || pending.length || receipt.received.length !== 1) throw Error(host + " incomplete replay")
  console.log({host, client: receipt.version, offers: receipt.received.length, practices: 2,
    unsupported: 0, quiet: controls.length, batches: batches.length})
}
if (digest(await archive.arrayBuffer()) !== before) throw Error("Package changed during replay")
console.log({version, bun: Bun.version, archive: before})
