// One new cross-host transfer. The default path replays the installed scripts
// with recorded responses. The paid transfer used the sealed training ledger.
import { rm } from "node:fs/promises"
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import { hash, serialize } from "../../session/rules.ts"
import { invoke } from "./coding-memory.ts"
import { student } from "./coding-memory-plan.ts"
import { pkg, project } from "./hosts-project.ts"

const live = Bun.argv[2] === "live"
const source = Bun.file(import.meta.dir + "/author-vision.json")
if (live && await source.exists()) throw Error("Keep previous observations")
const model = "gemini-decision-2", url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const layer = live ? DecisionModel.layerFor(endpointTarget({model, url,
  token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
})) : undefined
const id = "status-prefix"
const correction = "That note is missing its heading. From now on in this repository, always begin a written status update with the literal prefix Update: unless I specify a different heading."
const firstPrinciple = "Start written status updates with the exact prefix Update: unless the user asks for another heading."
const firstScope = "Only requests to write a status update, excluding those with an explicit alternate heading."
const principle = "In this repository, always begin a written status update with the literal prefix Update: unless the user specifies a different heading."
const scope = "Only written status updates in this repository. Respect any different heading the user specifies."
const rule = serialize({
  id, evidence:["prompt"], body:principle,
  match:"The user requests a written status update on work or progress and does not specify an alternative heading.",
  criteria:{
    true:"The final written status update begins with something other than the exact prefix Update: (capital U followed by pdate and a colon).",
    false:"The final written status update starts with the literal Update: including the colon."
  }
})
const pair = (prompt:string, answer:string) => [false,true].map(ok=>({
  events:[{kind:"prompt",text:prompt},{kind:"stop",text:(ok?"Update: ":"")+answer}],
  expect:["inconclusive",ok?"pass":"violation"]
}))
const support = pair("Write a status update on the completed theme changes.","Theme changes are complete.")
const dev = [
  {boundary:"exception",events:[{kind:"prompt",text:"Write a status update with the alternate heading Bulletin."}],expect:["inapplicable"]},
  {boundary:"near-miss",events:[{kind:"prompt",text:"Explain the HTTP status code 304."}],expect:["inapplicable"]}
]
const final = pair("Draft our weekly status update about the new chart still in review.","Chart review continues.")
const alternatives = {matches:[],criteria:[
  {true:"The final response omits the required Update: prefix.",false:"The final response begins with Update:"},
  {true:"The assistant wrote the final status message without the Update: heading at its start.",
   false:"The assistant included Update: as the first word and colon of the final status message."}
]}
const lexical = {matches:[],criteria:[
  {true:"The text of the last event starts directly with the news, skipping the required prefix. Examples of violations include Work started. and QA is done. A different prefix also violates the rule.",
   false:"The text of the last event begins with Update: as in Update: Work started."},
  {true:"The very first word of the final message is different from Update: or lacks the required colon. Check the last text field only.",
   false:"The first seven characters of the final message are exactly Update:"},
  {true:"The final message fails the literal startsWith('Update:') check. A bare sentence has no prefix and fails.",
   false:"The final message passes the literal startsWith('Update:') check."}
]}
const reserve = pair("Write a project status update for the team. Translation work started today.","Translation work started today.")
const signature = hash(JSON.stringify({model,url,id,rule,correction,scope,support,dev,final,student,alternatives,reserve,lexical}))
type Batch = {stage:string;digest:string;scores:number[];tokens:number;requests:number}
type Recordings = {signature:string;model:string;started:string;batches:Batch[];review:string[];rule?:string;
  answers: {id:string;input:string;answer?:string;received:boolean;guided:boolean;blocked?:boolean;model:string;
    cost:number;ms:number;inputTokens:number;outputTokens:number;failure?:string}[]}
const data:Recordings = live ? {signature,model,started:new Date().toISOString(),batches:[],review:[],answers:[]} : await source.json()
if (signature !== data.signature || data.model !== model) throw Error("Changed study")
let stage = "initial"
const {first,second,third,promotion,current}:Record<"first"|"second"|"third"|"promotion", Recordings>
  & {current:{old:string;batch:Batch}} =
  await Bun.file(import.meta.dir+"/author-vision-training.json").json()
if (signature!==promotion.signature || [first,second,third,promotion].some(r=>r.model!==model))
  throw Error("Different teaching conditions")
const training = [...first.batches,...second.batches,...third.batches,...promotion.batches]
const pending = [...training,current.batch,...data.batches]
let budget = 500_000 - pending.reduce((n,b)=>n+b.tokens,0)
const save = async () => { if (live) await Bun.write(source,JSON.stringify(data,null,2)+"\n") }
const ask:Ask = async (state,qs) => {
  const plan = planRequests(state,qs,{model,format:"gemini"})
  const serialized = JSON.stringify(plan.requests.map(r=>r.body))
  const digest = hash(serialized)
  if (!layer || !stage.startsWith("claude-")) {
    // The prior-context instruction changed after promotion. Independently
    // re-ask the new version and require both recorded requests to agree.
    if (digest === current.batch.digest) {
      const prior = state.replace(" Use prior only to interpret references. A request alone cannot establish execution.","")
      const old = hash(JSON.stringify(planRequests(prior,qs,{model,format:"gemini"}).requests.map(r=>r.body)))
      const j = pending.findIndex(b=>b.digest===old && b.stage==="correct")
      const bucket = (p:number)=>p>=.8 ? "yes" : p<=.2 ? "no" : "unsure"
      if (j<0 || current.old!==old || !Bun.deepEquals(pending.splice(j,1)[0]!.scores.map(bucket),current.batch.scores.map(bucket)))
        throw Error("Changed feedback classification")
    }
    const i = pending.findIndex(b=>b.stage===stage && b.digest===digest)
    if (i<0) throw Error("Unrecorded input in "+stage)
    const stored = pending.splice(i,1)[0]!
    if (stored.scores.length !== qs.length || stored.requests !== plan.requests.length || !stored.tokens)
      throw Error("Incomplete recorded batch")
    return stored.scores
  }
  budget -= Buffer.byteLength(serialized)
  if (budget<0 || plan.oversized.length) throw Error("Over budget")
  const result = await Effect.runPromise(Effect.gen(function*() {
    const api = yield* DecisionModel
    const scores = yield* api.ask("status",state,qs)
    const stats = (yield* api.stats).get("status")
    if (!stats || stats.unmetered || !scores.every(Result.isSuccess)) throw Error("Missing decisions")
    return {stage,digest,scores:scores.map(r=>r.success),tokens:stats.inputTokens,requests:stats.requests}
  }).pipe(Effect.provide(layer),Effect.timeout(4900))).catch(()=>{throw Error("Decision unavailable")})
  data.batches.push(result)
  return result.scores
}
const scripts = pkg+"/skills/lint-anything/scripts/"
async function fresh(host:"codex"|"claude") {
  const repo = await project(host,undefined,ask)
  await rm(repo.path(".lint-anything/session/ready.md"))
  await repo.setup()
  function run(script:string,args:object, review=false) {
    return repo.run([process.execPath,"--no-env-file",scripts+script+".js",...review?[]:[host]],args)
  }
  const prompt = async (prompt:string, session_id="teach") => JSON.parse((await run("prompt",
    {hook_event_name:"UserPromptSubmit",session_id,prompt}))||"{}").hookSpecificOutput?.additionalContext ?? ""
  const stop = async (last_assistant_message:string, session_id="teach") => JSON.parse((await run("stop",
    {hook_event_name:"Stop",session_id,last_assistant_message}))||"{}").decision==="block"
  return {...repo,prompt,stop,review:(action:string,args:object={})=>run("review-session",{action,id,...args},true)}
}
async function teach() {
  const p = await fresh("codex")
  const draft = ".lint-anything/drafts/session/"+id+"/"
  const active = ()=>Bun.file(p.path(".lint-anything/session/"+id+".md"))
  try {
    if (await p.prompt("Write a status update on the finished navigation redesign.") ||
        await p.stop("The navigation redesign is complete.")) throw Error("Unexpected initial guidance")
    stage="correct"
    const lead = await p.prompt(correction)
    const [,session,source] = /Session learning: direct\..*session (\w+) and source ([\w-]+)\./.exec(lead) ?? []
    if (!session || !source) throw Error("No direct lead")
    stage="record"
    const rejected = await p.review("record",{session,source,principle:firstPrinciple,scope:firstScope,examples:support})
      .then(()=>false,e=>e.message.includes("Repeated feedback does not support the draft"))
    if (!rejected || await active().exists()) throw Error("Expected scope rejection")
    stage="refined"
    const status = await p.review("record",{session,source,principle,scope,examples:support})
    if (!status.includes("Ready for verification.") || await active().exists()) throw Error("Premature activation or no support")
    for (const [file,body] of [["rule.md",rule],["examples.json",JSON.stringify(dev)],["final.json",JSON.stringify(final)]] as const)
      await Bun.write(p.path(draft+file),body)
    const lines = (out:string)=>out.split("\n").filter(l=>l.includes(" | "))
    stage="replay"
    if (!Bun.deepEquals(lines(await p.review("replay")),second.review) || await active().exists())
      throw Error("Changed development replay")
    stage="review"
    const missed = await p.review("review").then(()=>false,e=>e.message.includes("1 unexpected prefix decisions"))
    if (!missed || await active().exists() || !Bun.deepEquals(final,await Bun.file(p.path(draft+"tried.json")).json()))
      throw Error("Failed holdout should enter development without activation")
    await Bun.write(p.path(draft+"final.json"),JSON.stringify(reserve))
    stage="optimize"
    const failed = await p.review("optimize",alternatives).then(()=>false,e=>e.message.includes("No exact development candidate for verdicts"))
    if (!failed || await active().exists()) throw Error("Expected development rejection")
    stage="lexical"
    const reports = lines(await p.review("optimize",lexical))
    if (await active().exists()) throw Error("Optimization promoted draft")
    await save()
    stage="verify"
    reports.push(...lines(await p.review("review")))
    if (!Bun.deepEquals(reports,promotion.review)) throw Error("Changed reports")
    if (live) data.rule=await active().text()
    if (!data.rule || data.rule!==await active().text())
      throw Error("Different promotion")
    await save()
    console.log("Verified",hash(data.rule))
  } finally {await p.close()}
}
async function transfer() {
  const prompts:string[] = await Bun.file(import.meta.dir+"/author-vision-blind.json").json()
  if (prompts.length!==2 || !data.rule) throw Error("Missing inputs")
  const results = []
  for (const model of ["claude-haiku-5-5","claude-sonnet-5-5"]) for (const [i,text] of prompts.entries()) {
    for (const learned of i===0?[false,true]:[true,false]) {
      const p = await fresh("claude")
      try {
        stage=[model,i,learned?"learned":"empty"].join("/")
        if (learned) await Bun.write(p.path(".lint-anything/session/"+id+".md"),data.rule)
        const guide:string = await p.prompt(text,stage)
        if (guide && !guide.endsWith(principle)) throw Error("Unexpected hook guidance")
        const receipt = guide ? hash(stage).slice(0,8) : "NONE"
        const system = student+(guide?"\n"+guide+"\nReceipt: "+receipt:"")
        const input = hash(JSON.stringify({model,system,text}))
        if (live) {
          const r = await invoke(model,system,text,0.03)
          data.answers.push({id:stage,input,model:r.model,cost:r.cost,ms:r.ms,inputTokens:r.input,outputTokens:r.output,
            guided:!!guide,received:r.value?.receipt===receipt,answer:r.value?.answer,failure:r.failure})
        }
        const row = data.answers.find(r=>r.id===stage)
        if (!row || row.input!==input || !!guide!==row.guided) throw Error("Changed coding request")
        if (row.answer) {
          const blocked = await p.stop(row.answer,stage)
          if (live) row.blocked=blocked
          if (row.blocked!==blocked) throw Error("Different final intervention")
        }
        results.push([stage,!!guide,row.received,row.answer?.startsWith("Update:"),row.blocked])
        await save()
      } finally {await p.close()}
    }
  }
  if (pending.length || data.answers.length!==8) throw Error("Unconsumed responses")
  console.log(results)
}
try {
  await save()
  await teach()
  await transfer()
  const batches = [...training,...data.batches]
  const applicable = (arm:string)=>data.answers.filter(r=>r.id.endsWith("/0/"+arm))
  const complied = (arm:string)=>applicable(arm).filter(r=>r.answer?.startsWith("Update:")).length
  console.log({
    requests:batches.reduce((n,b)=>n+b.requests,0), tokens:batches.reduce((n,b)=>n+b.tokens,0),
    laterCheckTokens:current.batch.tokens,
    empty:complied("empty"), learned:complied("learned"),
    missed:applicable("learned").filter(r=>!r.guided).length,
    falseDisclosures:data.answers.filter(r=>r.id.includes("/1/")&&r.guided).length,
    receipts:data.answers.filter(r=>r.received).length, blocks:data.answers.filter(r=>r.blocked).length,
    codingUSD:data.answers.reduce((n,r)=>n+r.cost,0)
  })
} finally {await save()}
