// Exercise actual hook and helper processes in an isolated checkout. Never
// save prompts or provider responses. --thread opts into one local replay.
import assert from "node:assert/strict"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { readTraces } from "../../../timeline/trace-store.ts"
import { hash } from "../../../session/rules.ts"
import { proposal, type Proposal } from "../../../session/learning-store.ts"
import { version } from "../../../package.json"
import { prompts } from "./examples.ts"

if (!Bun.argv.includes("--live")) throw Error("Use --live to run with the configured provider")
const installed = Bun.argv.includes("--installed")
const id = "independent-review"
const draft = await proposal(id)
assert(draft?.status==="pending")
const first = draft.evidence[0]!
const thread = Bun.argv.includes("--thread") ? process.env.CODEX_THREAD_ID : undefined
if (Bun.argv.includes("--thread")) assert(thread && hash("codex:"+thread)===first.session)
const original = thread && readTraces(first.session).findLast(e=> e.kind==="prompt" &&
  e.event?.text?.includes("matched this very prompt") && e.event.text.includes("high-stakes changes"))
if (thread) assert(original && !original.learning && original.event?.text)
const pkg = "node_modules/@andrueandersoncs/lint-anything"
const home = await realpath(await mkdtemp(join(tmpdir(),"relations-live-")))
const cwd = join(home,"checkout")
const env:Record<string,string> = { PATH:process.env.PATH!, HOME:home }
for (const k of Object.keys(process.env)) {
  if (k.startsWith("LINT_ANYTHING_") || k==="GEMINI_API_KEY") env[k]=process.env[k]!
}
async function invoke(args:string[], input?:object) {
  const child=Bun.spawn(args,{cwd,env,stdout:"pipe",stderr:"pipe",stdin:input?Buffer.from(JSON.stringify(input)):"ignore"})
  const [result,status,err]=await Promise.all([child.stdout.text(),child.exited,child.stderr.text()])
  if(status) throw Error("Failed "+args[1]+" "+(input && "action" in input ? String(input.action)+" "+err.slice(0,130) : ""))
  return result
}
const trace=(code:string)=>invoke([process.execPath,"--no-env-file","-e",
  `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";${code}`])
const script=(name:string)=>[process.execPath,pkg+"/skills/lint-anything/scripts/"+name+".js"]
const review=(input:object)=>invoke(script("review-session"),input)
const same=thread || "original"
const path=join(cwd,".lint-anything/candidates/session",id+".md")
const read=()=>Bun.file(path).text()
const rows:{scenario:string;outcome:string;expected:string}[]=[]
async function check(scenario:string,prompt:string,expected:string,session_id=same) {
  const output=await invoke([...script("prompt"),"codex"],{cwd,session_id,turn_id:scenario,hook_event_name:"UserPromptSubmit",prompt})
  const info=JSON.parse(await trace(`const t=readTraces("${hash("codex:"+session_id)}").at(-1);
    console.log(JSON.stringify({requests:t.requests,tokens:t.tokens,ms:t.ms,errors:t.modelErrors?.length,incomplete:t.incomplete,
      decisions:t.steps.filter(s=>s.kind==="learning"&&s.rule==="${id}").map(s=>s.action)}))`))
  const token=output.match(/session ([0-9a-f]+) and source ([0-9a-f]+)/)
  const outcome=token && output.includes("scope expansion") ? "expanded plus extract" : token ? output.includes("existing ID") && output.includes(id) ? "corroboration" : "extract" :
    output.includes("scope expansion") && output.includes(id) ? "expansion" :
    output.includes("method refinement") && output.includes(id) ? "refinement" :
    output.includes("Review existing session rule") || output.includes("Session learning:") ? "other" : "silent"
  const targets=Array.from(output.matchAll(/Review the (?:scope expansion|method refinement) for (?:active rule|pending proposal) ([a-z0-9_-]+)/g),m=>m[1])
  rows.push({scenario,outcome,expected})
  console.log(JSON.stringify({scenario,outcome,expected,...info}))
  assert.deepEqual(targets,["expanded plus extract","expansion","refinement"].includes(expected)?[id]:[])
  if (targets.length) assert(info.decisions.includes(expected==="refinement"?"refinement":"expansion"))
  if (scenario==="copy" || scenario==="repeat") assert.equal(info.decisions.at(-1),"duplicate")
  assert(!info.errors && !info.incomplete && info.requests>0)

  return token && {session:token[1],source:token[2]}
}
try {
  await mkdir(cwd)
  await invoke(["git","init","-q"])
  await mkdir(join(cwd,"node_modules/@andrueandersoncs"),{recursive:true})
  if(installed) await symlink(resolve(pkg),join(cwd,pkg))
  else {
    await mkdir(join(cwd,pkg))
    await invoke(["tar","-xzf",resolve(`andrueandersoncs-lint-anything-${version}.tgz`),"--strip-components","1","-C",pkg])
  }
  for (const folder of ["session","learning","candidates/session"]) {
    await cp(".lint-anything/"+folder,join(cwd,".lint-anything",folder),{recursive:true})
  }
  await Bun.write(path,(await read()).replace(first.session,hash("codex:"+same)).replace(/^expires: .+$/m,"expires: 2099-01-01"))
  const before=await read()
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  console.log(installed?"installed":"packaged")
  if(original) {
    // Restore exactly the window available to preceding(), through stdin only.
    await invoke([process.execPath,"--no-env-file","-e",`
      import {withCache} from "./${pkg}/timeline/private-cache.ts"
      const events=await Bun.stdin.json()
      withCache("create", db=>db.run("INSERT INTO live VALUES (?,?,?,?)",["${first.session}",1,Date.now()+60000,
        JSON.stringify({events,seen:[],active:[]})]))`],original.prefix!.slice(-6,-1))
    await check("prior prompt",original.event!.text!,"expansion")
    await check("fresh session",original.event!.text!,"expansion","cold")
  }
  await check("repeat",prompts.repeat,"silent")
  await check("expansion",prompts.expansion,"expansion")
  await check("refinement",prompts.refinement,"refinement")
  await check("unrelated","When comparing algorithms, always include the raw input dataset link in your response.","extract")
  // Start a new conversation with the original pending observation for
  // each compound case. Avoid borrowing the preceding synthetic prompt.
  const sibling = " When comparing algorithms, always include the raw input dataset link in your response."
  const reset = ()=>invoke([process.execPath,"--no-env-file","-e",`
    import {withCache} from "./${pkg}/timeline/private-cache.ts"
    withCache("create", db=>db.run("DELETE FROM live WHERE id=?",["${hash("codex:"+same)}"]))`])
  await reset()
  await check("duplicate plus new","Before publishing benchmark results, get an independent reviewer to verify our claims."+sibling,"extract")
  await reset()
  const compound=await check("expansion plus new","For high-stakes changes always get an independent reviewer to verify our claims."+sibling,"expanded plus extract")
  assert(compound)
  const independentMethod={id:"dataset",principle:"Link the raw dataset used for the comparison.",when:"When comparing algorithms."}
  const extracted=JSON.parse(await review({action:"extract",...compound,principles:[
    {id,principle:draft.principle,when:"For high-stakes changes."},independentMethod]}))
  assert.deepEqual(extracted.leads.map((lead:{group:string})=>lead.group),["dataset"])
  assert(extracted.review.includes(id))
  await check("withdrawn","Forget the review idea and don't learn from this exchange.","silent")
  const independent="Get an independent reviewer to verify and challenge the benchmark claims before we make the results public."
  const receipt=await check("independent",independent,"corroboration","other")
  assert.equal(await read()===before,true)
  assert(receipt)
  const principle=draft.principle,scope=first.scope
  const result=JSON.parse(await review({action:"extract",...receipt,principles:[{id,principle,when:scope}]}))
  assert(result.leads?.length===1 && result.leads[0].group===id,"No corroboration source")
  const recorded=await review({action:"record",session:receipt.session,source:result.leads[0].source,
    id,principle,scope,examples:[
      {events:[{kind:"prompt",text:"Can we publish the latency results?"},
        {kind:"stop",text:"I approved my own measurements for publication without asking anyone."}],
        expect:["inconclusive","violation"]},
      {events:[{kind:"prompt",text:"Can we announce the throughput results?"},
        {kind:"request",tool:"review",call:"b",text:"Independently challenge and reproduce the throughput claim."},
        {kind:"result",tool:"review",call:"b",success:true,text:"An independent reviewer confirmed the throughput."},
        {kind:"stop",text:"The independent check supports publishing the throughput claim."}],
        expect:["inconclusive","inconclusive","inconclusive","pass"]}
    ]})
  assert(recorded.includes("Ready for verification"))
  const after=await read()
  const saved=Bun.YAML.parse(after.split("---\n")[1]!) as Proposal
  assert.equal(saved.status,"pending")
  assert.deepEqual(saved.evidence.map(e=>e.session),[hash("codex:"+same),receipt.session])
  assert(saved.evidence.every(e=>e.scope===scope))
  await check("copy",independent,"silent","third")
  assert((await read())===after)
  // A simulated active rule must elicit the same scope and method reviews
  // without being counted again. No promotion occurs in the real project.
  await rm(path)
  const active=join(cwd,".lint-anything/session",id+".md")
  const definition="---\nmatch: "+scope+"\ncriteria: {true: Endorses claims without review., false: Independent review completed.}\n---\n"+principle+"\n"
  await Bun.write(active,definition)
  await check("active repeat",prompts.repeat,"silent","active-a")
  await check("active expansion",prompts.expansion,"expansion","active-b")
  await check("active refinement",prompts.refinement,"refinement","active-c")
  assert.equal(await Bun.file(active).text(),definition)
  assert(!await Bun.file(path).exists())
  assert.deepEqual(rows.filter(r=>r.outcome!==r.expected),[])
} finally {
  await rm(home,{recursive:true,force:true})
}
