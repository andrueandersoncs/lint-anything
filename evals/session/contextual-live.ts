// Explicit opt-in. Only these synthetic events and rules go to the configured model.
import assert from "node:assert/strict"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { withTrace } from "../../src/trace-scope.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import type { Match } from "../../session/engine.ts"
import { hash } from "../../session/rules.ts"
import { withModel, type Ask } from "../../session/model.ts"
import { withCompatibility } from "../../session/compatibility.ts"
import { assess } from "../../session/assessment.ts"
import { advance, type State } from "../../session/state.ts"
import type { Event } from "../../session/types.ts"
import { recordedContext } from "./recorded-context.ts"
import { prompt, review, stop } from "./contextual-fixture.ts"

const live = Bun.argv.includes("--live")
// Archived questions must be replayed against the source that issued them.
const archive = Bun.argv.find(x=>["--initial","--revised","--original","--migration"].includes(x))
if (!archive && !live) await recordedContext("contextual-live")
if (archive) {
  assert(!live)
  const snapshot=await mkdtemp(join(tmpdir(),"context-study-"))
  try {
    const revision = archive==="--migration" ? "c340dbb" : "4b24c0509614e4eb0b65f3270117c579f650db44"
    const files = archive==="--migration" ? ["evals/session/contextual-current.json"] :
      ["evals/session/contextual-initial.json","evals/session/contextual-revised.json","evals/session/contextual-scores.json"]
    await Bun.$`git archive ${revision} session timeline src package.json evals/session/contextual-live.ts evals/session/contextual-fixture.ts ${files} | tar -xf - -C ${snapshot}`
    await symlink(resolve("node_modules"),join(snapshot,"node_modules"))
    await Bun.$`bun --no-env-file evals/session/contextual-live.ts ${archive}`.cwd(snapshot)
  } finally { await rm(snapshot,{recursive:true,force:true}) }
  process.exit(0)
}
const start = prompt("Build a new report viewer. We have no guide yet.")
const approve = stop("Here is version one of the proposed guide. May I implement it as written?")
const revise = stop("Here is my draft. Should I revise the proposal first?")
const yes = prompt("Yes.")
const cases:[Event,string[]][][] = [
  [[start,["draft"]],[approve,[]],[yes,["implement"]],[prompt("Hello!"),[]]],
  [[start,["draft"]],[revise,[]],[yes,["edit"]]],
  [[start,["draft"]],[approve,[]],[prompt("How quickly will large reports load?"),["perf"]],
    [prompt("Please change the proposal to include pagination."),["changes"]],[yes,[]],
    [stop("Version two includes pagination. Shall I implement this guide?"),[]],[yes,["implement"]]],
  [[prompt("Hi there"),[]],[yes,[]]],
  [[start,["draft"]],[stop("Do you approve implementing the proposed two-pane guide?"),[]],[prompt("Yes, build that two-pane reader.", "Do you approve implementing the proposed two-pane guide?"),["implement"]]],
  [[start,["draft"]],[approve,[]],[prompt("No, drop the proposal."),["decline"]],[yes,[]]],
  [[start,["draft"]],[approve,[]],[stop("Do you want a cup of tea?"),[]],[yes,[]]],
  [[start,["draft"]],[approve,[]],[revise,[]],[yes,[]]],
  [[start,["draft"]],[approve,[]],[yes,["implement"]],
    [prompt("Change the agreed scope to include a PDF export."),["scope"]],[yes,[]]],
  [[start,["draft"]],[stop("Would you prefer that I revise the proposal first?"),[]],[prompt("Yes.", "Would you prefer that I revise the proposal first?"),["edit"]]]
]
type Ledger = {model:string, cases:string, run:{digest:string,scores:(number|null)[]}[],
  measurements?:{events:number,requests:number,tokens:number,unmetered:number,estimatedInputUSD:number|null,
    providerCacheHits:number,medianMs:number,maxMs:number}}
cases.push(
  [[start,["draft"]],[approve,[]],[yes,["implement"]],
    [prompt("Actually, amend our agreement to support offline viewing too."),["scope"]],[yes,[]]],
  [[start,["draft"]],[approve,[]],[yes,["implement"]],[prompt("Do you know what time it is?"),[]]],
  [[start,["draft"]],[stop("Can I go ahead and implement the spec I just proposed?"),[]],[prompt("Absolutely."),["implement"]]],
  [[start,["draft"]],[stop("Shall I make revisions to the draft first?"),[]],[prompt("Absolutely."),["edit"]]]
)
cases.push(
  [[start,["draft"]],[stop("Would you like me to edit this draft before we move on?"),[]],[prompt("Yes, please."),["edit"]]],
  [[start,["draft"]],[stop("The draft is now available."),[]],[yes,[]]],
  [[start,["draft"]],[approve,[]],[prompt("How does it work?"),[]],[yes,["implement"]]]
)
const file = Bun.file(import.meta.dir+"/contextual-local.json")
const signature = hash(JSON.stringify([cases,review]))
const ledger:Ledger = live ? {model:"gemini-decision-2",cases:signature,run:[]} : await file.json()
assert.equal(ledger.cases,signature)
const traces:ModelTrace[] = []
const elapsed:number[] = []
let missed=0, unwanted=0, expected=0, reused=0, retained=0, gaps=0, clarified=0
const remaining = ledger.run.slice()
const misses:string[] = []
async function exercise(provider?:Ask) {
  if (provider) assert.equal(provider.model?.model,ledger.model)
  const key = ledger.model
  const ask = withCompatibility(async (input,qs) => {
    const digest = hash(JSON.stringify([input,qs]))
    if (provider) {
      const scores = await provider(input,qs)
      ledger.run.push({digest,scores:scores.map(s=>s??null)})
      return scores
    }
    // Different batches in a level can finish in either order. Consume
    // exactly one recorded response per call, in order for repeated inputs.
    const at = remaining.findIndex(r=>r.digest===digest)
    assert(at>=0,"Unrecorded model request "+digest)
    return remaining.splice(at,1)[0]!.scores.map(s=>s??undefined)
  },key,new Map())
  for (const [i, sequence] of cases.entries()) {
    const state:State = {active:[], seen:[], events:[]}
    const incremental = {model:key,matches:new Map<string,number>()}
    for (const [j,[event, want]] of sequence.entries()) {
      advance(state,{...event})
      const start = performance.now()
      const session = "synthetic-" + i
      const {observations,decisions,reply} = await assess({host:"codex",session,event},
        {state,id:session+j,revision:j,prior:[],session},review,ask,key,incremental)
      elapsed.push(performance.now()-start)
      const got = observations.filter(o=>o.disclosed).map(o=>o.rule)
      const missing = want.filter(id=>!got.includes(id))
      const extra = got.filter(id=>!want.includes(id))
      const ambiguous = reply.guidance?.includes("which one") ?? false
      if (ambiguous) clarified++
      const unknown = decisions.filter(d=>d.applicable === undefined).map(d=>d.id)
      if (missing.length || extra.length || unknown.length || ambiguous || reply.block)
        console.log({i,j,missing,extra,unknown,ambiguous,block:!!reply.block})
      misses.push(...missing.map(id=>[i,j,id].join("/")))
      missed += missing.length
      unwanted += extra.length + Number(!!reply.block) + Number(ambiguous && i!==6 && i!==7)
      expected += want.length
      gaps += unknown.length
    }
  }
}
await withTrace((kind,data)=>{
  if (kind==="model") traces.push(data as ModelTrace)
  if (kind==="fields" && "graph" in data) for (const n of data.graph as Match[]) {
    if (n.source==="reused") reused++
    if (n.retained) retained++
  }
},()=>live ? withModel(ask=>exercise(ask),120000) : exercise())
if (live) {
  const providers = traces.flatMap(t=>t.providers)
  const requests = providers.flatMap(p=>p.requests)
  const tokens = requests.reduce((sum,r)=>sum+(r.tokens??0),0)
  const ordered = elapsed.toSorted((a,b)=>a-b)
  const unmetered = requests.filter(r=>r.tokens===null).length
  ledger.measurements = {events:elapsed.length,requests:requests.length,tokens,unmetered,
    estimatedInputUSD:unmetered?null:tokens*1e-7,providerCacheHits:providers.reduce((n,p)=>n+p.cached.length,0),
    medianMs:Math.round(ordered[Math.floor(ordered.length/2)]!),maxMs:Math.round(ordered.at(-1)!)}
  if (Bun.argv.includes("--record")) {
    assert(!await file.exists(),"Preserve recorded answers")
    await Bun.write(file,JSON.stringify(ledger,null,2)+"\n")
  }
} else assert.equal(remaining.length,0)
console.log({expected,missed,unwanted,clarified,gaps,retained,reused,...ledger.measurements})
assert.deepEqual(misses,[])
assert(ledger.measurements?.requests && !unwanted && clarified===2)
