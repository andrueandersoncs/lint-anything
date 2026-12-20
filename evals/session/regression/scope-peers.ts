// Replay all checked-in synthetic examples on either side of the scope
// change. Preserve peer verdicts, correction credit and disclosure timing.
import {Schema} from "effect"
import {Suite,verifyTraces} from "../../../session/learning-store.ts"
import {replay,type Suites} from "../../../session/replay.ts"
import {withCompatibility} from "../../../session/compatibility.ts"
import {hash} from "../../../session/rules.ts"
import {beforeCommands,beforeVerdictScopes} from "../authoring-tree/evaluation/baseline.ts"
import {here,recorded,live} from "../authoring-tree/decision.ts"
import {model,url} from "../incremental-plan.ts"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const current=await beforeCommands()
const suites:Suites = new Map()
for(const r of current) if(r.criteria) {
  const traces=Schema.decodeUnknownSync(Suite)(await Bun.file(".lint-anything/examples/session/"+r.id+".json").json())
  verifyTraces(traces)
  suites.set(r.id,traces)
}
const archive=await Bun.file(here("../guides/migration/verification.json")).json()
const ask=await recorded("../regression/scope-peers")
function review(){
  return withCompatibility(async (evidence,questions)=>{
    const key=hash(JSON.stringify({model,url,evidence,questions}))
    return archive[key]?.scores ?? ask(evidence,questions)
  },hash(url+" "+model),new Map())
}
const before=await replay(await beforeVerdictScopes(),suites,review(),[],"Original")
const after=await replay(current,suites,review(),[],"Scoped",{before})
console.log({rules:current.length,examples:[...suites.values()].flat().length,prefixes:after.size})
