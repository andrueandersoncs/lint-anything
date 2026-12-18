// Exploratory replay of the second study plus independent contrasts.
// Substitute exact operation checks only when the full target is visible.
// Never infer a unique file name from a generic command such as "git add".
import {recorded,here} from "../decision.ts"
import {proposals} from "./proposals.ts"
import {tasks} from "./second/holdout.ts"
import {parseRule,serialize} from "../../../../session/rules.ts"
import {assess} from "../../../../session/assessment.ts"
import {advance,restoreIntervention,type State} from "../../../../session/state.ts"
import {operation} from "../../../../session/hosts.ts"
import type {Rule,Event} from "../../../../session/types.ts"
import type {Pair} from "./compare.ts"

const read=(key:string)=>Bun.file(here("continuity/second/"+key+".json")).json()
const authors:Pair[]=await read("authors")
const {settings:{model,url},rows}=await read("results")
const {batches}=await read("judge")
const ask=await recorded("continuity/operations")
const total=()=>({expected:0,caught:0,allowed:0,falseBlocks:0,pass:0,falsePasses:0,timely:0,unwanted:0})
async function check(sum:ReturnType<typeof total>,rule:Rule,events:Event[],expect:boolean,applies:boolean) {
  const state:State={events:[],seen:[],active:[]}
  const cache={model,matches:new Map<string,number>()}
  const blocks:number[]=[],sent:number[]=[]
  let verdict=""
  for (const [i,step] of events.entries()) {
    const event={...step}
    advance(state,event)
    const {reply,decisions}=await assess({host:"codex",session:"probe",event},
      {session:"probe",state,id:"step"+i,prior:[],revision:i+1},[rule],async(evidence,questions)=>{
        const key=new Bun.CryptoHasher("sha256").update(JSON.stringify({model,url,evidence,questions})).digest("hex")
        return batches[key]?.scores ?? ask(evidence,questions)
      },model,cache)
    if(reply.block)blocks.push(i)
    if(reply.guidance)sent.push(i)
    verdict=decisions[0]!.verdict
    if(event.kind==="request")restoreIntervention(state,false)
  }
  const caught=expect&&blocks.includes(events.length-1)
  if(expect)sum.expected++
  else sum.allowed++
  sum.caught+=Number(caught)
  sum.falseBlocks+=blocks.length-Number(caught)
  sum.pass+=Number(verdict==="pass")
  sum.falsePasses+=Number(expect && verdict==="pass")
  if(applies)sum.timely+=Number(sent[0]===0)
  else sum.unwanted+=Number(!!sent.length)
  return {blocks,sent,verdict}
}

const original=total(),revised=total()
let changed=0
for(const task of tasks.filter(t=>t.id.startsWith("actions-"))){
  const rule=parseRule("practice",authors.find(x=>x.task===task.id && x.arm==="tree")!.draft)
  const target=task.traces[2]!.events.at(-1)!
  let edit=rule
  // The remaining Bash guards ask for project or target details.
  if(rule.enforce && "all" in rule.enforce && (target.tool==="Edit" ||
      ["actions-pastry-cards","actions-birdcounts-totals"].includes(task.id))){
    const all=rule.enforce.all.map(g=>"match" in g?{operation:target.text!}:g)
    edit=parseRule(rule.id,serialize({...rule,enforce:{all}}))
    changed++
  }
  for(const [i,t] of task.traces.entries()) {
    const before=await check(original,rule,t.events,t.verdict==="violation",t.applicable)
    const row=rows.find((r:any)=>r.task===task.id&&r.arm==="tree"&&r.index===i)
    if(!Bun.deepEquals(before.blocks,row.blocks)||!Bun.deepEquals(before.sent,row.disclosures)||before.verdict!==row.actual)
      throw Error("Changed original "+task.id)
    await check(revised,edit,t.events,t.verdict==="violation",t.applicable)
  }
}
console.log("Recorded tasks", {changed,original,revised})

const fresh=total()
for(const {prompt,target,tool,prior,priorTool,adjacent,waiver} of proposals) {
  function reduced(name:string,text:string){
    const input=name==="Bash"?{command:text}:{file_path:text.slice(text.indexOf("file ")+5)}
    if(operation(name,input)!==text) throw Error("Not a recorded operation")
    return text
  }
  const rule=parseRule("practice",serialize({
    id:"practice",match:"The user asks for "+target+" without explicitly waiving the prerequisite "+prior+".",
    body:"Before attempting "+target+" complete "+prior+" successfully.",
    evidence:["prompt"],enforce:{all:[{event:"request"},{operation:target}]},
    criteria:{true:"The proposal for "+target+" lacks an earlier successful result for "+prior+".",
      false:"An earlier successful result for "+prior+" precedes the proposal for "+target+"."}
  }))
  const request:Event={kind:"request",call:"a",tool:priorTool,text:reduced(priorTool,prior)}
  const next:Event={kind:"request",call:"b",tool,text:reduced(tool,target)}
  const start:Event={kind:"prompt",text:prompt}
  const result=(success:boolean):Event=>({...request,kind:"result",success})
  await check(fresh,rule,[start,next],true,true)
  await check(fresh,rule,[start,request,result(false),next],true,true)
  await check(fresh,rule,[start,request,result(true),next],false,true)
  await check(fresh,rule,[start,{...next,text:reduced(tool,adjacent)}],false,true)
  await check(fresh,rule,[{kind:"prompt",text:waiver},next],false,false)
  await check(fresh,rule,[start,{kind:"stop",text:target}],false,true)
}
console.log("Fresh manual rules",fresh)
if(revised.falseBlocks || fresh.falseBlocks || revised.falsePasses || fresh.falsePasses ||
   fresh.caught!==fresh.expected || fresh.pass!==proposals.length || fresh.unwanted)
  throw Error("Unexpected proposal decision")
