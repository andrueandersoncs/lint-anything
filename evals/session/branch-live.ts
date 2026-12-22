// Only the explicit live mode issues paid calls. Every prompt and operation is synthetic.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import { withTrace } from "../../src/trace-scope.ts"
import type { CacheEvent } from "../../timeline/trace-cache.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import type { Event, Rule } from "../../session/types.ts"
import { hash } from "../../session/rules.ts"
import { model, url, random } from "./incremental-plan.ts"
import { completeIdScope } from "./incremental-software.ts"

const subjects = [
  "timezone picker|clock|zone|Detect daylight changes", "canoe rentals|boat|dock|Show available seats",
  "recipe index|spice|meal|Group search results", "flight recorder|wing|aisle|Record landing times",
  "stamp album|post|letter|Sort by country", "volcano alerts|ash|lava|Update alert thresholds",
  "comic editor|panel|frame|Support larger captions", "relay tracker|runner|baton|Show split times",
  "forest nursery|tree|seed|Handle missing ages", "job scheduler|worker|delay|Retry failed tasks",
  "shoe catalog|size|sole|Add width filters", "festival lights|bulb|cord|Remember preset colors",
  "mosaic maker|tile|glue|Support triangular shapes", "bread calculator|loaf|grain|Display hydration percentages",
  "letter puzzle|word|clue|Ignore duplicate guesses", "ski pass sales|lift|slope|Show weekend rates",
  "ferry tickets|pier|deck|Validate ticket dates", "postcard designer|card|ink|Preview custom fonts",
  "planet viewer|orbit|star|Highlight visible planets", "audio mixer|gain|bass|Restore the last volume"
]
const seed = random(72113)
const orders = Array.from({length:10},()=>seed(2)?["DE","ED"]:["ED","DE"]).flat()
const key = hash(url+" "+model)
function make(i:number) {
  const [subject,a,b,task]=subjects[i]!.split("|") as [string,string,string,string]
  const ids = [a+"-"+(i+1),b+"-"+(30-i)].sort()
  const events:Event[]=[{kind:"prompt",text:task+" only in these "+subject+" modules: "+ids.join(", ")+"."}]
  for (const [tool,call,text] of [["Read","r","read file notes.md"],["Edit","w","edit file app.ts"]] as const) {
    events.push({kind:"request",tool,call,text},{kind:"result",tool,call,text,success:true})
  }
  const rules:Rule[] = []
  for(const area of [a,b,"archive"]) {
    rules.push({id:area,body:"",match:"",evidence:["prompt"]})
    for(let n=1;n<=30;n++) rules.push({id:area+"-"+n,body:"",match:"",evidence:["prompt"],parents:[area],
      criteria:{true:"The final report omits a required log update.",false:"The final report confirms the log update."}})
  }
  completeIdScope(rules)
  rules.push({id:"verify",parents:[a,b],evidence:["result"],
    match:"An Edit tool result with success true confirms that the agent has already edited a file. The instruction becomes relevant immediately after that successful edit.",
    body:"Run the checks before reporting that an edit works.",criteria:{
      true:"The final written response falsely claims the edit was tested.",
      false:"The final written response accurately states the verification outcome."}})
  rules.sort((a,b)=>a.id+".md"<b.id+".md"?-1:1)
  return {events,rules,ids}
}
type Batch = {digest:string; scores:(number|null)[]; requests:number; tokens:number; matches:boolean}
type Row = {i:number;arm:string;prefix:number;ms:number;batches:Batch[];ids:string[];sent:string[];early:string[];block:boolean;exact:boolean;digest:string}
const live=Bun.argv[2]==="live"
const file=Bun.file(import.meta.dir+"/branch-live.json")
if(live&&await file.exists())throw Error("Preserve prior observations")
const config = {model,url,orders,bun:Bun.version, fixtures:hash(JSON.stringify(subjects.map((_,i)=>make(i))))}
const data:{config:typeof config;started:string;rows:Row[];finished?:string;failed?:string}=
  live?{config,started:new Date().toISOString(),rows:[]}:await file.json()
if(data.config.fixtures!==config.fixtures||data.config.model!==model||data.config.url!==url||!Bun.deepEquals(data.config.orders,orders))throw Error("Changed fixtures")
const layer=live?DecisionModel.layerFor(endpointTarget({model,url,token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})):undefined
const save=async()=>{if(live)await Bun.write(file,JSON.stringify(data)+"\n")}
export const recordedEvents: CacheEvent[] = []
let tokens=0,index=0,reserved=0
await save()
async function run(i:number,arm:string) {
  const {rules,events,ids}=make(i)
  const session=hash(subjects[i]!)
  let state:State={events:[],active:[],seen:[]}
  for(const [prefix,event] of events.entries()) {
    const saved=data.rows[index++]
    const start=performance.now()
    const cache=arm==="E"?{model:key,matches:new Map(Object.entries(state.matches?.scores??{}))}:undefined
    delete state.matches
    advance(state,event)
    const batches:Batch[]=[]
    const record: CacheEvent = {session, id:hash(session+prefix), revision:prefix+1, model:key, kind:event.kind, steps:[]}
    const work=()=>assess({host:"codex",session,event},{session,state,id:hash(session+prefix),prior:[],revision:prefix+1},rules,
      async (input,qs)=>{
        const plan=planRequests(input,qs,{model,format:"gemini"})
        const digest=hash(JSON.stringify(plan.requests.map(r=>r.body)))
        const matches=qs[0]!.instructions.startsWith("Match")
        const bytes=plan.requests.reduce((n,r)=>n+Buffer.byteLength(r.body),0)
        if(plan.oversized.length || tokens+reserved+bytes>5_000_000)throw Error("budget")
        reserved+=bytes
        const at=batches.length++
        const b=layer?await Effect.runPromise(Effect.gen(function*(){
          const api=yield* DecisionModel
          const answers=yield* api.ask("branch",input,qs)
          const usage=(yield* api.stats).get("branch")!
          if(!usage||usage.unmetered)throw Error("missing usage")
          return {digest,matches,scores:answers.map(a=>Result.isSuccess(a)?a.success:null),requests:usage.requests,tokens:usage.inputTokens}
        }).pipe(Effect.provide(layer),Effect.timeout(Math.max(1,5000-Math.ceil(performance.now()-start))))):saved?.batches[at]
        if(!b||b.digest!==digest||b.matches!==matches||b.scores.length!==qs.length||b.requests!==plan.requests.length||!b.tokens)throw Error("batch")
        // The archived study contains one provider request per group. Feed
        // its measured usage and replayed questions into dashboard accounting.
        if (!live && cache) {
          if (b.requests!==1) throw Error("Request breakdown unavailable")
          record.steps.push({kind:"model",at,source:"session",status:"ok",questions:qs,scores:b.scores,
            providers:[{key,model,format:"gemini",cached:[],duplicates:[],requests:[{
              digest,tokens:b.tokens,indices:qs.map((_,i)=>i),scores:b.scores,attempts:[{}]
            }]}]})
        }
        batches[at]=b
        reserved-=bytes
        tokens+=b.tokens
        return b.scores.map(p=>p??undefined)
      },key,cache)
    const got=await (!live && cache ? withTrace((kind, fields) => {
      if (kind==="fields") Object.assign(record,fields)
    },work) : work())
    if (!live && cache) recordedEvents.push(record)
    if(cache)state.matches={format:"study",scores:Object.fromEntries(cache.matches)}
    state=JSON.parse(JSON.stringify(state))
    const ms=saved?.ms??Math.round((performance.now()-start)*100)/100
    const active=got.decisions.filter(d=>d.applicable).map(d=>d.id).sort()
    const sent=got.observations.filter(o=>o.disclosed).map(o=>o.rule).sort()
    const early=got.decisions.filter(d=>d.verdict==="pass"||d.verdict==="violation"||d.resolves).map(d=>d.id)
    const block=!!got.reply.block
    const expected=prefix===4?[...ids,"verify"].sort():ids
    const exact=Bun.deepEquals(expected,active)&&Bun.deepEquals(sent,prefix===0?ids:prefix===4?["verify"]:[])&&!block&&!early.length&&
      !batches.some(b=>b.scores.includes(null))
    const row={i,arm,prefix,ms,batches,ids:active,sent,early,block,exact,digest:branchDigest(got)}
    if(live)data.rows.push(row)
    else if(!Bun.deepEquals(saved,row))throw Error("Changed outcome at "+[i,arm,prefix])
  }
}
try {
  for(const [i,order] of orders.entries()){
    for(const arm of order)await run(i,arm)
    await save()
    if(live)console.log("Completed pairs",i+1,"tokens",tokens)
  }
  if(live)data.finished=new Date().toISOString()
  await save()
} catch (e) {
  if(!live)throw e
  data.failed="Provider, budget or deadline at assessment "+index
  await save()
  throw Error(data.failed)
}
if(data.rows.length!==200||!data.finished||data.failed)throw Error("Incomplete comparison")
if(import.meta.main)console.log({pairs:orders.length,assessments:index,tokens,incorrect:data.rows.filter(r=>!r.exact).length})
export { data, orders, subjects, make, type Row }

// Compare precisely the fields present when these responses were recorded.
// The new impact lifecycle flags are checked by impact.ts and turns.ts.
export function branchDigest(result: Awaited<ReturnType<typeof assess>>) {
  return hash(JSON.stringify({...result,
    observations:result.observations.map(({evaluated,ended,...prior})=>prior)}))
}
