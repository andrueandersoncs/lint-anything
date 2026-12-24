import type { Ask } from "../session/model.ts"
import { localInput } from "../session/scenario.ts"
import type { Event, Host } from "../session/types.ts"
import { answered, checks, check, combineObservations, route } from "../session/detector.ts"

const signals = checks("file-review")

export interface Context {
  prompt: string
  host?: Host
  annotations?: Event["annotations"]
  mixed?: boolean
  recent: string
  policies: Record<string, string>
  candidates: Record<string, string>
}

// A second suggestion needs evidence of a distinct file convention.
// A linked proposal or a disputed finding already identifies its subject.
function needsFileEvidence(result: Detection) {
  return !result.candidate && ["approval", "candidate", "draft"].includes(result.action)
}

export function fileView(context: Context) {
  const state = localInput({kind:"prompt", text:context.prompt},context.host)
  const ids = Object.keys(context.candidates).sort((a,b)=>{
    const left = context.candidates[a]!, right = context.candidates[b]!
    return left < right ? -1 : left > right ? 1 : 0
  })
  const pending = ids.map((id, item)=>({item, proposal:context.candidates[id]}))
  return {state, ids, pending, active:Object.keys(context.policies).length>0}
}

// A standing preference is a claim in the latest message. Recognizing it
// must not depend on an old conversation, policy name or pending proposal.
// Only the comparisons get the proposals, addressed by local position.
export async function reviewFiles(view:ReturnType<typeof fileView>, ask:Ask) {
  const {state,active,pending,ids} = view
  const scores = [...await ask(state,[...signals.values()])]
  if (scores.length!==signals.size) throw Error("Incomplete file evidence")
  if (pending.length) {
    const questions = pending.flatMap(({item})=>[
      check("file-evidence","pending",item), check("file-evidence","conflict",item)
    ])
    scores.push(...await ask(JSON.stringify({human:JSON.parse(state), pending}),questions))
  }
  return fileDecision(scores,ids,active)
}

export async function verifyFile(context:Context, state:string, detection:Detection, ask:Ask, practice:boolean) {
  // A possible correction alone cannot identify a file-based lesson
  // without preceding work, a known convention or an observable change.
  const p = detection.probabilities
  const objection = p.implicit! >= .6
  const local = detection.action === "candidate" && p.local! >= .6
  const standalone = !context.recent.trim() && !Object.keys(context.policies).length && !Object.keys(context.candidates).length
  const decision = await combineObservations("file-scope", {
    "practice-offered":practice,
    annotated:!!context.annotations?.length, unmatched:!detection.candidate, uncorrected:p.correction! < .6,
    mixed:!!context.mixed, objection, ordinary:!objection, initial:!context.recent.trim(),
    proposal:detection.action==="draft" || detection.action==="candidate", standalone, nonlocal:!local,
    distinct:needsFileEvidence(detection), observable:p.observable! >= .6, unobservable:p.observable! < .6,
    candidate:detection.action==="candidate", inactive:!Object.keys(context.policies).length
  })
  const requireConvention = decision.has("convention")
  const mixedFile = decision.has("separate")
  const skip = {...detection, action:"skip" as const}
  if (decision.has("skip")) return skip
  async function score(id:string) {
    const [value] = await ask(state,[check("file-evidence",id)])
    if (value === undefined || !(value >= 0 && value <= 1)) throw Error("Missing file evidence")
    return value
  }
  if (requireConvention || mixedFile) {
    p.fileConvention = await score("convention")
    if (p.fileConvention < .8 || mixedFile && await score("independent") < .8) return skip
  }
  if (!requireConvention && detection.action === "draft") {
    p.sessionOnly = await score("session-only")
    if (p.sessionOnly >= .8) return skip
  }
  return detection
}

export async function fileDecision(scores:readonly (number|undefined)[],ids:string[],active:boolean) {
  if (scores.length!==signals.size+ids.length*2 || Array.from(scores).some(p=>p===undefined || !(p>=0 && p<=1)))
    throw Error("Incomplete file evidence")
  const {has,score} = await route("file-review",answered([...signals.values()],scores.slice(0,signals.size)),{turn:""},active ? ["active"] : [])
  const subjects = scores.slice(signals.size)
  const probabilities = Object.fromEntries([...signals.keys()].map(name=>[name,score(name)!]))
  const matches = ids.map((_, i) => subjects[2*i]!)
  const best = Math.max(...matches)
  // A tie cannot identify which proposal the user addressed. File order
  // and names cannot supply that missing evidence.
  const tied = best >= 0.6 && matches.indexOf(best)!==matches.lastIndexOf(best)
  const index = best >= 0.6 && !tied ? matches.indexOf(best) : -1
  const candidate = ids[index]
  const conflict = candidate && subjects[2*index+1]! >= 0.65
  // A disputed finding already identifies an observable artifact even when
  // the latest message alone would look like a conversational objection.
  function choose() {
    if (has("temporary")) return "skip"
    if (has("revise")) return "false-positive"
    if (has("gap")) return "miss"
    if (has("narrow")) return "exception"
    if (has("disregard") || tied) return "skip"
    if (conflict) return "conflict"
    if (has("approval-scope")) return "approval"
    if (candidate) return "candidate"
    if (has("publish-draft")) return "draft"
    if (has("consider") || has("investigate")) return "candidate"
    return "skip"
  }
  return { action: choose(), probabilities, candidate } as const
}

export type Detection = Awaited<ReturnType<typeof fileDecision>>
