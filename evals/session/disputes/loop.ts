// Full packaged loop with a deterministic model. No user settings or accounts.
import {Database} from "bun:sqlite"
import {project,pkg} from "../hosts-project.ts"
let resumed=0, scores=0
const p=await project("codex",undefined,async(state,qs)=>{
  if (state.startsWith("Reassess")) return [.01,.99,.99]
  if (qs[0]?.instructions.startsWith("Does the current user request involve")) {
    resumed++
    const request=JSON.parse(state).request
    return [request.includes("publish") ? .99 : .01,request.includes("Update") ? .99 : .01,request.includes("only") ? .99 : .01]
  }
  if(state.startsWith("Original")||state.startsWith("Revised")) {
    scores++
    return qs.map(q=>{
      if(q.instructions==="preserved pass")return state.includes("add alarm") ? .99 : .01
      if(q.instructions==="preserved breach")return state.includes("drop breach") ? .01 : .99
      return state.startsWith("Original")||q.instructions.includes("forbidden")||
        (state.includes("including aliases")&&q.instructions.includes("blocked alias")) ? .99 : .01
    })
  }
  return qs.map(()=>.01)
})
const script=(name:string,...args:string[])=>[process.execPath,"--no-env-file",pkg+"/dist/scripts/"+name+".js",...args]
const name="audit/channel",path="write.ts",source='publish("harbor")\n'
const write=(target:string,text:string)=>Bun.write(p.path(target),text)
const active=".lint-anything/rules/"+name+".md", examples=".lint-anything/examples/"+name+".json"
const draft=".lint-anything/drafts/"+name+"/"
const policy=`---
select: bun .lint-anything/lib/items.ts
criteria: {true: Unapproved destination, false: Approved destination}
---
Original. Only harbor is approved.
`
const revised=policy.replace("Original.","Revised.")
const pair=(bad:string,good:string)=>({path,before:{line:1,source:bad},after:{line:1,source:good}})
const history=JSON.stringify(pair("forbidden previous","previous approved"))
const dev={...pair("forbidden new",source),cases:[{name:"allowed",path,line:1,source:"also approved",expect:"pass"}]}
const final=pair("forbidden fresh","fresh approved")
function expect(ok:unknown,label:string){if(!ok)throw Error(label)}
const stop=(session_id:string,again=false)=>p.run(script("stop","codex"),{session_id,hook_event_name:"Stop",last_assistant_message:"Updated.",stop_hook_active:again})
const prompt=(session_id:string,prompt:string)=>p.run(script("prompt","codex"),{session_id,hook_event_name:"UserPromptSubmit",prompt})
const lookup=async()=>JSON.parse(await p.run(script("confirm"),{reviews:name}))
try{
  await p.setup()
  p.env.PATH=p.env.BUN_INSTALL+"/bin:"+p.env.PATH
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await write(active,policy)
  await write(examples,history)
  await write(path,source)
  await write(".lint-anything/lib/items.ts",'console.log(JSON.stringify({id:"one",path:"write.ts",lines:[1,1],text:(await Bun.file("write.ts").text()).trim()}))')
  const check=JSON.parse(await stop("first")).reason.match(/"check":"([^"]+)"/)[1]
  const target={rule:name,location:"write.ts:1-1"}
  await p.run(script("confirm"),{check,dispute:{...target,quote:"harbor"}})
  const result=await p.run(script("tool","codex"),{session_id:"first",hook_event_name:"PostToolUse",
    tool_name:"Bash",tool_use_id:"submit",tool_input:{command:"bun confirm.js"},tool_response:{exit_code:0}})
  expect(result.includes("review.js")&&result.includes("replay.js")&&result.includes("final.json"),"missing handoff")
  expect(JSON.parse(await p.run(script("confirm"),{check,verdict:target})).next.includes("review.js"),"missing fallback")
  expect(!await stop("first",true),"second block")
  const request="Update publish to send approved events"
  expect(!(await prompt("later","Update the theme")).includes("review.js"),"unrelated edits")
  expect(!(await prompt("later","hello")).includes("review.js"),"irrelevant offer")
  expect(!(await prompt("later","Explain publish only")).includes("review.js"),"read-only offer")
  expect(!(await prompt("later","Update publish in write.ts only")).includes("review.js"),"restricted edits")
  expect((await prompt("later",request)).includes("review.js"),"abandoned work lost")
  expect(!(await prompt("later",request+" now")).includes("review.js"),"duplicate reminder")
  const {refinement}=await lookup()
  expect(refinement,"missing refinement")
  const review=(id:string)=>p.run(script("review"),{name,correction:"Keep approved destinations",refinement:id})
  async function rejected(id:string,why:string) {
    const error=await review(id).then(()=>"",error=>String(error))
    expect(error.includes(why),"expected "+why+" got "+error)
    expect(await Bun.file(p.path(active)).text()===policy&&await Bun.file(p.path(examples)).text()===history,"failed draft published")
  }
  await write(draft+"policy.md",revised)
  await write(draft+"examples.json",JSON.stringify(dev))
  await write(draft+"final.json",JSON.stringify(final))
  await rejected("foreign","stale")
  await write(path,"changed")
  await rejected(refinement,"stale")
  await write(path,source)
  await write(draft+"policy.md",revised.replace("bun .lint-anything/lib/items.ts","touch unsafe"))
  await rejected(refinement,"Preserve the reviewed selector")
  expect(!await Bun.file(p.path("unsafe")).exists(),"unsafe selector executed")
  await write(draft+"policy.md",revised)
  await write(draft+"examples.json",JSON.stringify({...dev,after:{line:1,source:"invented"}}))
  await rejected(refinement,"exact unchanged file")
  await write(draft+"examples.json",JSON.stringify(dev))
  // A reserved example cannot reuse a development source under a new name.
  const reused={name:"renamed",path,line:1,source:dev.after.source,expect:"pass"}
  await write(draft+"final.json",JSON.stringify({...final,cases:[reused]}))
  await rejected(refinement,"renamed reuses development source")
  // The mandatory pair passes. The third case alone rejects this revision.
  const reserve=pair("forbidden reserve","approved reserve")
  const alias={name:"alias boundary",path,line:1,source:"blocked alias boundary",expect:"violation"}
  await write(draft+"final.json",JSON.stringify({...reserve,cases:[alias]}))
  await rejected(refinement,"incorrect verdict")
  await write(draft+"final.json",JSON.stringify(pair("blocked alias","fresh pass")))
  await rejected(refinement,"incorrect verdict")
  expect((await lookup()).refinement===refinement,"lost failed evidence")
  // All consumed final cases become development evidence on the next draft.
  dev.cases.push({name:"reserve forbidden",path,...reserve.before,expect:"violation"},
    {name:"reserve approved",path,...reserve.after,expect:"pass"},alias)
  dev.cases.push({name:"alias",path,line:1,source:"blocked alias",expect:"violation"},
    {name:"approved alias",path,line:1,source:"fresh pass",expect:"pass"})
  const corrected=revised.replace("Revised.","Revised including aliases.")
  await write(draft+"policy.md",corrected)
  await write(draft+"examples.json",JSON.stringify(dev))
  const replay=await p.run(script("replay",draft+"policy.md",draft+"examples.json",examples))
  expect(replay.includes("Caught 5/5")&&replay.includes("Passed 5/5"),"development replay")
  const extras=[{name:"alternate",path,line:1,source:"approved alternate",expect:"pass"},
    {name:"restricted",path,line:1,source:"blocked alias alternate",expect:"violation"}]
  await write(draft+"final.json",JSON.stringify({...final,cases:extras}))
  const resultFile=(await review(refinement)).split("\n").at(-1)!
  const report=await Bun.file(p.path(resultFile)).text()
  expect(report.includes("Verified and activated") && extras.every(c=>report.includes("final "+c.name)),"missing final verdicts")
  expect(await Bun.file(p.path(active)).text()===corrected,"old policy")
  expect((await Bun.file(p.path(examples)).text()).includes("forbidden previous"),"lost prior suite")
  const saved=await p.run(script("replay",active,examples))
  expect(saved.includes("Caught 7/7")&&saved.includes("Passed 7/7"),"lost final examples")
  const db=new Database(p.path(".lint-anything/cache/impact.sqlite"),{readonly:true})
  try{expect(db.query<any,[]>("SELECT count(*) n FROM dispute_reviews").get()?.n===0,"queue not consumed")}finally{db.close()}
  expect(!await stop("clean"),"repeated false positive")
  await write(path,"forbidden new")
  expect((await stop("breach")).includes("block"),"lost true violation")
  const calls=resumed
  await prompt("no-work",request)
  expect(resumed===calls,"unnecessary requests")
  console.log("Verified trigger, recovery, suppression, failed reviews, queue completion and fresh enforcement",{scores,resumed})

  // Two disputed IDs in the same file, with and without a selector path.
  // The live selection also contains both an unrelated pass and a real breach.
  const data=(...rows:object[])=>JSON.stringify(rows)+"\n"
  const allowed={id:"whole",path,text:"permitted destination"}
  const summary={id:"summary",text:"computed destination"}
  const mixed=data(allowed,summary,{id:"other",text:"preserved pass"},{id:"violation",text:"preserved breach"})
  await write(path,mixed)
  await write(active,policy+"Check item IDs.\n")
  await Bun.file(p.path(examples)).delete()
  await write(".lint-anything/lib/items.ts",'for (const row of await Bun.file("write.ts").json()) console.log(JSON.stringify(row))')
  const receipt=JSON.parse(await stop("items")).reason.match(/"check":"([^"]+)"/)[1]
  for(const {id:location,text:quote} of [allowed,summary])
    await p.run(script("confirm"),{check:receipt,dispute:{rule:name,location,quote}})
  const message=await p.run(script("tool","codex"),{session_id:"items",hook_event_name:"PostToolUse",
    tool_name:"Bash",tool_use_id:"submit",tool_input:{command:"bun confirm.js"},tool_response:{exit_code:0}})
  expect(message.includes("exact ID"),"missing item guidance")
  const batch=await lookup()
  expect(batch.refinement && batch.locations.length===2,"missing current item disputes")
  const fixture=(text:string)=>({item:allowed.id,source:data({...allowed,text})})
  const suite={
    path,before:fixture("forbidden item"),after:{item:allowed.id,source:mixed},
    cases:[
      {path,name:"computed",item:summary.id,source:mixed,expect:"pass"},
      {path,name:"bad",...fixture("forbidden other"),expect:"violation"},
      {path,name:"ok",...fixture("approved other"),expect:"pass"}
    ]
  }
  await write(draft+"final.json",JSON.stringify({path,before:fixture("forbidden final"),after:fixture("approved final")}))
  const updated=revised+"Check item IDs.\n"
  async function refuse(change:object,why:string,variant=updated){
    await write(draft+"policy.md",variant)
    await write(draft+"examples.json",JSON.stringify({...suite,...change}))
    const error=await review(batch.refinement).then(()=>"",error=>String(error))
    expect(error.includes(why),"expected "+why+" got "+error)
    expect((await lookup()).refinement===batch.refinement,"lost item reviews")
    expect(await Bun.file(p.path(active)).text()===policy+"Check item IDs.\n","unsound draft published")
  }
  await refuse({after:{...suite.after,line:1}},"exactly one target")
  await refuse({after:{...suite.after,source:data(allowed)}},"exact unchanged file")
  const fake=(source:string)=>({cases:[{...suite.cases[0],source},...suite.cases.slice(1)]})
  await refuse(fake(data(summary,summary)),"Missing selector coverage")
  await refuse(fake(data({...summary,text:"fabricated"})),"exact disputed text")
  await refuse({},"undisputed text item",updated+"drop breach")
  await refuse({},"undisputed text item",updated+"add alarm")
  await write(draft+"policy.md",updated)
  const itemReport=(await review(batch.refinement)).split("\n").at(-1)!
  expect((await Bun.file(p.path(itemReport)).text()).includes("Unchanged verdicts on other text items · 2"),"missing mixed verification")
  expect(!(await lookup()).refinement,"item reviews still open")
  const retained=await p.run(script("replay",active,examples))
  expect(retained.includes("Caught 3/3")&&retained.includes("Passed 4/4"),"saved item replay")
  expect((await stop("unresolved")).includes("block"),"unrelated breach cleared")
  const scan=Bun.spawn([process.execPath,"node_modules/.bin/lint-anything"],{
    cwd:p.cwd,env:p.env,stdout:"pipe",stderr:"pipe",timeout:30000})
  const [status,out,err]=await Promise.all([scan.exited,scan.stdout.text(),scan.stderr.text()])
  expect(status===1&&(out+err).includes("4 checks: 1 violation, 0 review, 0 inconclusive, 3 pass"),"wrong real scan "+out+err)
  await write(path,data(allowed,summary,{id:"other",text:"preserved pass"}))
  expect(!await stop("repaired"),"item false alarm remains")
  console.log("Verified item IDs, pathless and whole-file disputes, ambiguity, mixed verdicts and saved replay")
}finally{await p.close()}
