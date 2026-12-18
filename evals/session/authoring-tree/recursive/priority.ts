// Exploratory allocation of exactly the same eligible bodies. These
// rankings leave match semantics unchanged. routes.ts separately verifies
// the production hook against the selected 0.8 ranked configuration.
import { matches, type Match } from "../../../../session/engine.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { selectGuidance } from "../../../../session/guidance.ts"
import { model } from "../../incremental-plan.ts"
import { recorded } from "../decision.ts"
import { tasks } from "../full/holdout.ts"
import { corpus } from "./install.ts"

if (import.meta.main && Bun.argv.length > 2) throw Error("Offline comparison only")
const rules = await corpus()
const ask = withCompatibility(await recorded("recursive/route-scores"),model,new Map())
if (!await reviewCompatibility(rules,ask)) throw Error("Expected a reviewed graph")
const expected = await Bun.file(import.meta.dir+"/../full/expected.json").json()
const routes = await Bun.file(import.meta.dir+"/routes.json").json()
const observations = []
for (const {id,prompt} of tasks) {
  const graph = new Map<string,Match>()
  const reached = await matches(rules,[{kind:"prompt",text:prompt}],ask,{graph})
  const eligible = rules.filter(r => r.body && reached.get(r.id))
  if (!Bun.deepEquals(eligible.map(r=>r.id), routes[id].matched)) throw Error("Changed eligibility "+id)
  const priority = (id:string) => graph.get(id)?.score ?? 0
  observations.push({id,eligible,priority})
}
const counts = []
for (const floor of [0.8,0.9,0.95]) for (const ranked of [false,true]) {
  let required=0, complete=0, extras=0
  for (const {id,eligible,priority} of observations) {
    const candidates = eligible.filter(r=>priority(r.id)>=floor)
    if (ranked) candidates.sort((a,b)=>priority(b.id)-priority(a.id))
    const sent = [...selectGuidance(candidates,new Set(candidates.map(r=>r.id)))]
    if (floor===0.8 && !ranked && !Bun.deepEquals(sent,routes[id].sent)) throw Error("Changed selection")
    const label = expected[id]
    const met = label.required.filter((r:string)=>sent.includes(r)).length
    required+=met
    complete+=Number(met===label.required.length)
    extras+=sent.filter(k=>!label.required.includes(k)&&!label.optional.includes(k)).length
  }
  counts.push({floor,ranked,required,complete,extras})
}
console.table(counts)
export const selections = Object.fromEntries(observations.map(({id,eligible,priority})=>{
  const ranked = eligible.toSorted((a,b)=>priority(b.id)-priority(a.id))
  const selected = selectGuidance(ranked,new Set(ranked.map(r=>r.id)))
  return [id,{sent:eligible.filter(r=>selected.has(r.id)).map(r=>r.id)}]
}))
