// Exercise an actual review, later prompt hooks in different processes,
// edits, provider changes and dashboard replays. Synthetic loopback only.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scenarioQuestion } from "../../../../session/scenario.ts"
import { hash, serialize } from "../../../../session/rules.ts"
import { live, save } from "../decision.ts"

const repo = join(import.meta.dir,"../../../..")
const root = await mkdtemp(join(tmpdir(),"rule-compatibility-"))
const path = (name:string) => join(root, ".lint-anything", name)
const counts: Record<string,number> = {}
const inputs: Record<string, string> = {}
let step = ""
const server = Bun.serve({hostname:"127.0.0.1",port:0, async fetch(req) {
  const {state,questions} = await req.json() as {state:string,questions:Record<string,{instructions:string}>}
  const review = state.startsWith('{"instructions":[')
  if (review) {
    counts[step] = (counts[step] ?? 0) + 1
    inputs[step] = JSON.stringify({state,questions})
  }
  function answer(q:string) {
    if (review) {
      if (state.includes("Unclear")) return .5
      if (state.includes("Disagree")) return .99
      return q.includes("can be followed alongside") && !state.includes("Forbid") ||
        q.includes("contradicts another instruction") && state.includes("Forbid") ? .99 : .01
    }
    if (["Writing a release note.", "Publishing a release note.", "Release note."].some(s=>q===scenarioQuestion(s).instructions))
      return state.includes("Prepare") || state.includes("missing") || state.includes("present") ? .99 : .01
    if (q===scenarioQuestion(criteria.true).instructions) return state.includes("missing") ? .99 : .01
    if (q===scenarioQuestion(criteria.false).instructions) return state.includes("missing") ? .01 : .99
    return .01
  }
  return Response.json({answers:Object.fromEntries(Object.entries(questions).map(([id,q])=>[id,{noul:answer(q.instructions)}]))})
}})
async function run(cmd:string[], input:object={}, model="fixture", expected=0) {
  const child = Bun.spawn([process.execPath,"--no-env-file",...cmd],{cwd:root,stdin:new Blob([JSON.stringify(input)]),
    stdout:"pipe",stderr:"pipe",env:{HOME:root,LINT_ANYTHING_ENDPOINT:server.url.origin,LINT_ANYTHING_MODEL:model}})
  const [status,out,err] = await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  if (status !== expected) throw Error(step + " " + out + err)
  return out
}
const criteria = { true:"Required information missing.", false:"Required information present." }
const route = (match:string) => serialize({id:"release",match,body:""})
const rule = (body:string, conflicts?:string[]) => serialize({id:"version",parents:["release"],match:"Release note.",body,criteria,conflicts})
const version = path("session/version.md"), parent = path("session/release.md")
const draft = (name:string) => path("drafts/session/version/"+name)
const current = "Include the product version."
const prompt = (text:string) => ({kind:"prompt",text})
const pair = (name:string) => [
  {events:[prompt("Prepare "+name)],expect:["inconclusive"],peers:{date:true}},
  ...["missing","present"].map((text,i)=>({
    events:[prompt("Prepare "+name),{kind:"stop",text}],expect:["inconclusive",i?"pass":"violation"]
  }))
]
const observations: { name:string; checks:number; disclose:boolean; missing:number; changed:boolean; pair:string }[] = []
const traces = JSON.stringify(join(repo,"timeline/trace-store.ts"))
try {
  await run(["-e",'import {changeTrace} from '+traces+'; changeTrace({action:"capture",enabled:true,days:1})'])
  await Bun.write(parent,route("Writing a release note."))
  await Bun.write(path("session/date.md"),rule("Include the release date."))
  await Bun.write(version,rule("Include the version."))
  await Bun.write(draft("rule.md"),rule(current))
  await Bun.write(draft("examples.json"),JSON.stringify([...pair("a release note for the announcement"), ...["exception","near-miss"]
    .map(boundary=>({boundary,events:[prompt("Skip "+boundary)],expect:["inapplicable"]}))]))
  await Bun.write(draft("final.json"),JSON.stringify(pair("release notes")))
  const review = (status=0) => run([join(repo,"session/review-session.ts")],{action:"review",id:"version"},"fixture",status)
  step = "review"
  await review()
  if (await Bun.file(version).text() !== rule(current) || counts.review !== 2) throw Error("Expected one check per version")
  async function hook(name:string, expected:number, disclose:boolean, model="fixture") {
    step = name
    const output = await run([join(repo,"learning/prompt.ts"),"codex"],{
      hook_event_name:"UserPromptSubmit",session_id:name,prompt:"Prepare a release note."
    },model)
    if ((counts[step] ?? 0) !== expected || output.includes("Include the release date.") !== disclose ||
        output.includes(current) !== disclose) throw Error(JSON.stringify({name,counts,output}))
    const playback = JSON.parse(await run(["-e",
      'import {readTraces} from '+traces+'; import {replayTrace} from '+JSON.stringify(join(repo,"timeline/trace-replay.ts"))+
      '; const trace = readTraces("'+hash("codex:"+name)+'"); const p=await replayTrace(trace,{mode:"offline",traversal:"both"});'+
      ' console.log(JSON.stringify({missing:p.missing+p.full.missing,changed:p.events[0].changed,pair:p.pairs[0]}))']))
    if (playback.missing || playback.changed || playback.pair !== "same") throw Error(JSON.stringify({name,playback}))
    observations.push({name,checks:counts[step] ?? 0,disclose,...playback})
  }
  await hook("activated",0,true)
  await hook("new-session",0,true)
  await hook("new-model",1,true,"another")
  await Bun.write(parent,route("Publishing a release note."))
  await hook("ancestor-edited",1,true)
  if (inputs["new-model"] !== inputs["ancestor-edited"]) throw Error("Cache identity leaked into model input")
  await hook("ancestor-reused",0,true)
  await Bun.write(version,rule(current,["date"]))
  await hook("explicit",0,false)
  for (const label of ["Unclear","Disagree","Forbid"]) {
    await Bun.write(version,rule(label+" the version."))
    await hook(label,1,false)
    await hook(label+"-again",0,false)
  }
  await Bun.write(version,rule(current))
  await Bun.write(draft("rule.md"),rule("Forbid release dates."))
  step = "rejected"
  await review(1)
  if (await Bun.file(version).text() !== rule(current)) throw Error("Rejection changed active rule")
  await hook("retained",0,true)
  await Bun.write(version,rule("Forbid release dates."))
  await hook("manual",1,false)
  const result = { counts, observations }
  const output = join(import.meta.dir,"compatibility-flow.json")
  if (live) save(output,result)
  else if (!Bun.deepEquals(result,await Bun.file(output).json())) throw Error("Changed compatibility flow")
  console.log("Verified",observations.length,"synthetic prompt hooks and offline comparisons",counts)
} finally {
  server.stop(true)
  await rm(root,{recursive:true,force:true})
}
