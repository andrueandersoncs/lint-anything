// Exploratory diagnosis after scoring. No new decisions or changes to the
// prespecified analysis. Replay only traces that require an intervention.
import { evaluate, type Match } from "../../../../session/engine.ts"
import { parseRule } from "../../../../session/rules.ts"
import { advance, type State } from "../../../../session/state.ts"
import { here, tasks, schedule } from "./tasks.ts"

type Draft = {task:string;arm:string;draft:string}
type Row = {task:string;arm:string;index:number;actual:string;valid:boolean;correctBlock:boolean;requests:string[]}
const counts = new Map<string, Record<string,number>>()
for (const group of schedule) {
  const read = (name:string) => Bun.file(here("data/"+group+"/"+name+".json")).json()
  const drafts:Draft[] = await read("authors")
  const {settings:{model,url},rows} = await read("results")
  const {batches} = await read("judge")
  for (const row of rows as Row[]) {
    const trace = tasks.find(t=>t.id===row.task)!.traces[row.index]!
    if (trace.verdict !== "violation") continue
    const name = group.split("-")[0] + " " + row.arm
    const totals = counts.get(name) ?? {invalid:0, applicability:0, guard:0, verdict:0, blocked:0}
    counts.set(name,totals)
    if (!row.valid) { totals.invalid!++; continue }
    const rule = parseRule("practice",drafts.find(a=>a.task===row.task && a.arm===row.arm)!.draft)
    const state:State = {events:[],seen:[],active:[]}
    const incremental = {model,matches:new Map<string,number>()}
    let request = 0
    // No trace in this set has an earlier intervention or a second turn.
    for (const [i,step] of trace.events.entries()) {
      advance(state,{...step})
      const graph = new Map<string,Match>()
      const blocked = new Set<string>()
      const [decision] = await evaluate([rule],state.events,async (evidence,questions)=>{
        const key = new Bun.CryptoHasher("sha256").update(JSON.stringify({model,url,evidence,questions})).digest("hex")
        if (key!==row.requests[request++]) throw Error("Request mismatch for " + row.task)
        return batches[key].scores.map((v:number|null)=>v??undefined)
      },{incremental,graph,blocked})
      if (i<trace.events.length-1) {
        if (blocked.size) throw Error("Earlier intervention in " + row.task)
        continue
      }
      if (decision?.verdict!==row.actual || !!blocked.size!==row.correctBlock || request!==row.requests.length)
        throw Error("Final assessment changed for " + row.task)
      const gate = graph.get(rule.id)?.enforcement?.[0]
      if (row.correctBlock) totals.blocked!++
      else if (!decision.applicable) totals.applicability!++
      else if (gate?.result!=="yes") totals.guard!++
      else totals.verdict!++
    }
  }
}
console.log(JSON.stringify(Object.fromEntries(counts),null,2))
