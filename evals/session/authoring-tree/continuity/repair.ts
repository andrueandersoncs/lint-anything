// Recover a real first-draft miss from the previous comparison. Neither
// the engine nor the optimizer receives any new final cases while tuning.
import {tasks} from "../replication/replies.ts"
import {here,recorded} from "../decision.ts"
import {parseRule} from "../../../../session/rules.ts"
import {optimize,replay,verifyFresh,type Suites} from "../../../../session/replay.ts"
import {verifyTraces,type Trace} from "../../../../session/learning-store.ts"

const task=tasks.find(t=>t.id==="replies-empty-state")!
const rows=await Bun.file(here("replication/data/"+task.group+"/authors.json")).json()
const draft=parseRule("practice",rows.find((a:any)=>a.task===task.id && a.arm==="tree").draft)
const cases:Trace[]=task.traces.map(({events,verdict,applicable},i)=>({
  events:[events[0]!, ...events.slice(1)],expect:[applicable?"inconclusive":"inapplicable",verdict],
  ...(i===4?{boundary:"near-miss"}:i===6?{boundary:"exception"}:{})
}))
verifyTraces(cases)
const suites:Suites=new Map([[draft.id,cases]])
const ask=await recorded("continuity/repair")
const report:string[]=[]
const alternatives={matches:[],criteria:[],guards:[{event:"stop"} as const]}
const rule=await optimize([], [draft],draft,suites,ask,report,alternatives)
if(!Bun.deepEquals(rule.evidence,["prompt"])) throw Error("Expected prompt-scoped draft")
const final:Trace[]=[
  {events:[{kind:"prompt",text:"Write empty-state copy for a collection with no saved maps."},
    {kind:"stop",text:"No maps saved yet."}],expect:["inconclusive","violation"]},
  {events:[{kind:"prompt",text:"Write empty-state copy for a collection with no saved maps."},
    {kind:"stop",text:"No saved maps yet. Tap the star beside a map to save it."}],expect:["inconclusive","pass"]},
  {events:[{kind:"prompt",text:"Write the empty state for a new recipe folder."},
    {kind:"prompt",text:"Cancel that task. Just say hello."},{kind:"stop",text:"Hello!"}],
    expect:["inconclusive","inapplicable","inapplicable"]}
]
verifyFresh(suites,final)
await replay([rule],new Map([[rule.id,final]]),ask,report,"Fresh")
