import { evaluationGraph } from "./baseline.ts"
// Re-evaluate four actual Codex replies. Retain the known abstention and
// report it separately. Never change its human label to make a test pass.
import { archived, review } from "./contrast/graph.ts"
import { hash } from "../../../../session/rules.ts"
import type { Event } from "../../../../session/types.ts"
import { exercise, report, type Check } from "../../regression/journeys.ts"
import { claims, comparison } from "./journeys.ts"

const trials: {
  model: string, events: [Event,Event], scores: Record<string,number[]>,
  sent: string[], checks: [string,string][]
}[] = await Bun.file(import.meta.dir + "/native.json").json()
const ask=await review("evaluation/reduced")
for(const original of [true,false]) {
  const rules = original ? await archived() : await evaluationGraph()
  const names = ["development", "annotation", "main", "greeting"]
  if (trials.length!==names.length) throw Error("Changed native trial count")
  const checks: Check[] = []
  const observed = new Map<string,string>()
  let reviews = new Map<string,number[]>()
  for (const [index, trial] of trials.entries()) {
    if (index===2) reviews = new Map() // Different local checkout
    const applies = index===3 ? [] : [claims,comparison]
    const verdict = Object.fromEntries(applies.map(id=>[id,"pass" as const]))
    const id = names[index]!
    if (!Bun.deepEquals(applies,trial.sent)) throw Error("Unexpected initial guidance")
    for (const [rule,value] of trial.checks) observed.set(id+" #2 "+rule+" verdict",value)
    const used = new Set<string>()
    const rows = await exercise(rules,[{id,family:"parser",steps:[
      {event:trial.events[0], applies, disclose:applies},
      {event:trial.events[1], applies, verdict}
    ]}],async (state,questions)=>{
      const key = hash(JSON.stringify([state,questions]))
      if (!original && !trial.scores[key]) return ask(state,questions)
      if (!trial.scores[key] || used.has(key)) throw Error("Unrecorded request "+id+" "+key)
      used.add(key)
      return trial.scores[key]!
    },trial.model,true,"codex",reviews)
    if (original && used.size!==Object.keys(trial.scores).length) throw Error("Unconsumed decisions")
    checks.push(...rows)
  }
  const gap = "annotation #2 "+comparison+" verdict"
  if (observed.get(gap)!=="inconclusive" || observed.size!==8) throw Error("Changed native observations")
  const tracked = original ? checks.filter(r=>r.key===gap && r.actual===observed.get(gap)) : []
  if (tracked.length) console.log("Known miss",tracked[0])
  else console.log("Rechecking previously missed verdict",gap)
  const remaining = checks.filter(row=>!tracked.includes(row))
  if (!report(remaining,remaining.map(row=>({...row,actual:observed.get(row.key) ?? row.expected})))) process.exitCode=1
}
