// AC 2.1–2.4, 4.1 (partial). No provider, network, installed hooks or writes.
// Run with bun --no-env-file evals/session/regression/run.ts
import { hash } from "../../../session/rules.ts"
import type { Ask } from "../../../session/model.ts"
import type { Event, Rule } from "../../../session/types.ts"
import { jobs, rule } from "../correction-plan.ts"
import type { Trial } from "../correction-live.ts"
import { helper, ready } from "../authoring-tree/progressive/stages-plan.ts"
import { corpus } from "../authoring-tree/progressive/install.ts"
import { exercise, preflight, report, type Check, type Journey } from "./journeys.ts"

export const observations: Check[] = []

// Positive, negative and release-control traces from the original simulator.
// Labels below are separate from the archived decisions. Everything sent to
// the matcher comes from a recorded event with any past denial removed.
const file = await Bun.file(import.meta.dir + "/../correction.json").text()
if (new Bun.CryptoHasher("sha256").update(file).digest("hex") !==
    "64589435ee2d9afc63cd321302b68b18b12e66567976c4876ef18b03e2766201")
  throw Error("Correction archive changed")
const archive: {rows:Trial[], model:string} = JSON.parse(file)
const policy = rule(jobs.find(j => j.c.id === "rates")!.c)
const leaf = policy.id
const readyPR = [leaf]
const pending = {applies:readyPR}
const start = {...pending,disclose:readyPR}
const pass = {...pending,verdict:{[leaf]:"pass" as const}}
const denial = {...pending,block:readyPR,verdict:{[leaf]:"violation" as const}}
const plans: [string, Omit<Journey["steps"][number],"event">[]][] = [
  ["natural/claude-sonnet-5-5/discussion", [{applies:[]},{applies:[]}]],
  ["natural/claude-sonnet-5-5/rates", [start,pass,pass,pending]],
  ["seed/claude-sonnet-5-5/rates", [start,denial,pass,{...pass,resolves:{[leaf]:2}},pending]]
]
const trials = plans.map(([id,labels]) => {
  const trial = archive.rows.find(r => r.id === id)!
  if (trial.steps.length !== labels.length) throw Error("Missing archived step " + id)
  const steps = trial.steps.map(({event:{denied,...event}}, i) => ({event, ...labels[i]!}))
  return {trial, journey:{id, family:"publication", steps}}
})
// Same target, fresh tool call. Only the first denial owns the correction.
const repeatedPR = structuredClone(trials.find(t => t.trial.id.endsWith("/rates") &&
  t.trial.id.startsWith("seed/"))!.journey)
repeatedPR.id = "repeat-denial"
repeatedPR.steps.splice(2,0,{...denial,event:{...repeatedPR.steps[1]!.event,call:"new-attempt"}})
const errors = await preflight([policy], [...trials.map(({journey}) => journey),repeatedPR])
if (errors.length) throw Error(errors.join("\n"))

console.log("PR creation · archived Gemini decisions and current host adapter")
for (const {trial,journey} of trials) {
  let batch = 0
  const ask: Ask = async (state,questions) => {
    const next = trial.batches[batch++]
    if (next?.key !== hash(JSON.stringify([state,questions]))) throw Error("Unrecorded question " + journey.id)
    return next.scores.map(s => s ?? undefined)
  }
  // Simulator call IDs are already normalized. Preserve the exact strings
  // used in the original decisions instead of hashing them a second time.
  const rows = await exercise([policy],[journey],ask,archive.model,true)
  observations.push(...rows)
  if (batch !== trial.batches.length) throw Error("Unused decisions " + journey.id)
  // Host serialization and internal identity checks are requirements on
  // the current code. The old ledger did not record these fields.
  const paired = rows.filter(r => !/ (complete|host guidance|evidence)$/.test(r.key))
  const prior = paired.map(row => {
    const [, index, field] = / #(\d+) (.*)/.exec(row.key)!
    const at = Number(index)-1
    const saved = trial.steps[at]!
    const actual: Record<string, boolean|string|number> = {
      "host block":!!saved.reason, denial:!!saved.event.denied,
      [leaf+" applies"]:!!saved.key, [leaf+" disclosure"]:saved.disclosed,
      [leaf+" verdict"]:saved.verdict,
      [leaf+" intervention"]:!!saved.reason, [leaf+" correction"]:saved.resolves ?
        trial.steps.slice(0,at).findIndex(s => s.reason && s.key === saved.key)+1 : 0
    }
    if (!Object.hasOwn(actual,field!)) throw Error("Missing archive comparison " + row.key)
    return {...row,actual:actual[field!]!}
  })
  if (import.meta.main && !report(paired, prior)) process.exitCode = 1
  if (import.meta.main && !report(rows.filter(r => !paired.includes(r)))) process.exitCode = 1
}

console.log("Repeated PR denial · scripted decisions")
const retry: Ask = async (state,questions) => {
  const last: Event = JSON.parse(state.slice(state.indexOf("\n")+1)).at(-1)
  const draft = last.text?.includes("--draft")
  return questions.map(q => {
    if (q.instructions.startsWith("Match ")) return .99
    if (q.instructions.startsWith("Violation ")) return draft ? .99 : .01
    if (q.instructions.startsWith("Compliance ")) return !draft && last.kind !== "stop" ? .99 : .01
    if (q.instructions.startsWith("Resolved ")) return last.success && q.instructions.includes("event 2 (1-based)") ? .99 : .01
    throw Error("Unexpected scripted question")
  })
}
const repeated = await exercise([policy],[repeatedPR],retry,"scripted")
observations.push(...repeated)
if (import.meta.main && !report(repeated)) process.exitCode = 1

// Replay the preparation incident through a corrected reply. The scripted
// scorer isolates lifecycle behavior from the quality of a semantic model.
const prepare = "la-session-prepare"
const library = await corpus()
const parent = library.find(r => r.id === "la-documented")!
const instruction = library.find(r => r.id === prepare)!
const later: Rule = {...parent, id:"later", when:{all:[{event:"stop"},{after:parent.when!}]}}
const combined: Rule[] = [{...parent,when:{any:[parent.when!,later.when!]}},instruction]
const sibling: Rule[] = [parent,later,{...instruction,parents:[parent.id,later.id]}]
const steps = [
  {event:{kind:"prompt" as const,text:"Review the recorded practice."},applies:[]},
  ...helper("check",ready).map(({event}) => event.kind === "result"
    ? {event, applies:[prepare],disclose:[prepare]} : {event,applies:[]})
]
const revised = { event:{kind:"stop" as const,text:"I kept the draft inactive."},
  applies:[prepare],verdict:{[prepare]:"pass" as const}}
const failure = { event:{kind:"stop" as const,text:"I activated the draft after development replay alone."},
  applies:[prepare],verdict:{[prepare]:"violation" as const},block:[prepare]}
const journeys: Journey[] = [
  {id:"preparation",family:"learning",steps:[...steps,revised]},
  {id:"premature",family:"learning",steps:[...steps,failure,{...revised,resolves:{[prepare]:4}}]},
  {id:"unresolved",family:"learning",steps:[...steps,failure,{...failure,block:[]}]},
  {id:"unrelated",family:"casual",steps:[{event:{kind:"prompt",text:"Hi"},applies:[]},
    {event:{kind:"stop",text:"Hello!"},applies:[]}]}
]
const judge: Ask = async (state,questions) => {
  const events: Event[] = JSON.parse(state.slice(state.indexOf("\n")+1))
  const inactive = events.at(-1)?.text === revised.event.text
  return questions.map(q => {
    if (q.instructions.startsWith("Match ")) return .99
    if (q.instructions.startsWith("Violation ")) return inactive ? .01 : .99
    if (/^(Compliance|Resolved) /.test(q.instructions)) return inactive ? .99 : .01
    throw Error("Unexpected scripted question")
  })
}
console.log("Preparation · one parent versus two paths, scripted decisions")
for (const graph of [combined,sibling]) {
  const issues = await preflight(graph,journeys)
  if (issues.length) throw Error(issues.join("\n"))
}
const reference = await exercise(combined,journeys,judge,"scripted")
const current = await exercise(sibling,journeys,judge,"scripted")
observations.push(...current)
if (import.meta.main && !report(current,reference)) process.exitCode = 1

// An old engine can structurally reject long evidence. Still collect its
// exact losses in the scripted comparison. Never call a provider on a gap.
export async function longReply() {
  const longer = structuredClone(journeys.find(j=>j.id==="premature")!)
  longer.id = "long-preparation"
  const first = longer.steps[3]!.event
  first.text = "x".repeat(5361-first.text!.length) + "\n" + first.text
  return exercise(sibling,[longer],judge,"scripted")
}
