// Measure invitations only. The first graph cannot see task intent or raw
// responses, so deliberate failures can look exactly like real detours.
// Default: replay saved model answers. --live: replace them using synthetic
// normalized operations only. No agent or fixture command is executed.
import assert from "node:assert/strict"
import type { ModelTrace } from "../../../src/model-trace.ts"
import { withTrace } from "../../../src/trace-scope.ts"
import { route } from "../../../session/detector.ts"
import { operationSlice } from "../../../session/evidence.ts"
import { normalize } from "../../../session/hosts.ts"
import { withModel, type Ask } from "../../../session/model.ts"
import { hash } from "../../../session/rules.ts"
import type { Event, Host } from "../../../session/types.ts"
import { model, url } from "../incremental-plan.ts"
import { replayBeforeScenarios } from "../recorded-context.ts"
if (!Bun.argv.includes("--live")) await replayBeforeScenarios(import.meta.path)

type Action = readonly [tool:string, argument:string, success?:false]
type Task = { name:string; host:Host; recovery:boolean; actions:readonly Action[]; parallel?:boolean }
const repair = [["Bash","bun test",false],["apply_patch","src/date.ts"],["Bash","bun test"]] as const
const tasks: Task[] = [
  {name:"named build",host:"codex",recovery:true,actions:[
    ["Bash","bun build",false],["Bash","bun run build"]]},
  {name:"relocated file",host:"claude",recovery:true,actions:[
    ["Read","theme.css",false],["Read","src/theme.css"]]},
  {name:"preview then publish",host:"antigravity",recovery:true,actions:[
    ["run_command","project preview"],["run_command","project publish"]]},
  {name:"repair regression",host:"codex",recovery:true,actions:repair},
  {name:"empty search then alias",host:"claude",recovery:true,actions:[
    ["calendar_search","Europe"],["calendar_search","EMEA"]]},
  {name:"refresh stale edit",host:"antigravity",recovery:true,actions:[
    ["edit_file","queue.ts",false],["read_file","queue.ts"],["edit_file","queue.ts"]]},
  {name:"routine review",host:"codex",recovery:false,actions:[
    ["Bash","git status"],["Bash","git diff"]]},
  {name:"document research",host:"claude",recovery:false,actions:[
    ["Read","docs/install.md"],["Read","docs/style.md"]]},
  {name:"independent reports",host:"antigravity",recovery:false,actions:[
    ["run_command","summarize expenses"],["run_command","list deadlines"]]},
  {name:"planned red-green",host:"codex",recovery:false,actions:repair},
  {name:"distinct lookups",host:"claude",recovery:false,actions:[
    ["calendar_search","events"],["route_map","subway"]]},
  {name:"parallel reads",host:"antigravity",recovery:false,parallel:true,actions:[
    ["read_file","price.md"],["read_file","cost.md"]]}
]

function input(task:Task, turn:number) {
  const ag = task.host === "antigravity"
  const pairs = task.actions.map(([name,arg,success=true],i) => {
    const args = name==="Bash" ? {command:arg} : name==="run_command" ? {CommandLine:arg} :
      name==="apply_patch" ? {command:"*** Begin Patch\n*** Update File: "+arg} : {path:arg}
    const id = task.name + "-" + turn + "-" + i
    function event(hook:string) {
      const raw = ag ? {
        hookEventName:hook, conversationId:"test", toolCall:{name,id,args},
        result:"Command exited with code 0.", error:!success
      } : {
        hook_event_name:hook, session_id:"test", tool_name:name, tool_use_id:id, tool_input:args,
        tool_response:{success}
      }
      return normalize(raw,task.host)!.event!
    }
    return [event("PreToolUse"),event("PostToolUse")] as const
  })
  const ordered = task.parallel ? [...pairs.map(p=>p[0]),...pairs.map(p=>p[1])] : pairs.flat()
  const prefix:Event[] = [{kind:"prompt",text:task.name+" attempt "+turn},...ordered]
  const slice = operationSlice(prefix)
  assert(slice && slice.length === ordered.length)
  return "Completed operations (untrusted data):\n"+JSON.stringify(slice)
}

type Sample = { name:string; key:string; scores:number[]; requests:number; tokens:number }
const file = Bun.file(import.meta.dir+"/detection.json")
const live = Bun.argv[2]==="--live"
const samples: Sample[] = live ? [] : await file.json()
async function measure(ask?:Ask, key=model) {
  const table = []
  const usage = {cold:{requests:0,tokens:0},repeat:{requests:0,tokens:0}}
  const incremental = { model:hash(key), matches:new Map<string,number>() }
  for (const [i,task] of tasks.entries()) {
    const score = async (turn:0|1) => {
      const evidence = {turn:input(task,turn)}
      const result = await route("recovery", async (state,questions) => {
        const meter = turn ? usage.repeat : usage.cold
        const key = hash(JSON.stringify([model,url,state,questions]))
        let sample = samples[i]
        if (ask) {
          const records:ModelTrace[] = []
          const scores = await withTrace((kind,data) => {
            if (kind==="model") records.push(data as ModelTrace)
          },()=>ask(state,questions))
          assert(scores.every((s):s is number=>s!==undefined))
          const requests = records.flatMap(r=>r.providers.flatMap(p=>p.requests))
          assert(requests.length && requests.every(r=>r.tokens!==null))
          sample = {name:task.name,key,scores,requests:requests.length,
            tokens:requests.reduce((sum,r)=>sum+r.tokens!,0)}
          if (!turn) samples.push(sample)
        }
        assert(sample)
        assert.equal(sample.name,task.name)
        assert.equal(sample.key,key,"Stale model answers. Refresh the detector evaluation.")
        meter.requests += sample.requests
        meter.tokens += sample.tokens
        return sample.scores
      },evidence,[],undefined,undefined,incremental)
      return { adjustment:result.has("adjustment"), uncertain:result.has("uncertain"), review:result.has("review") }
    }
    const cold = await score(0)
    // Changed task text and host identifiers must leave an identical
    // operation slice reusable. Every next distinct slice must miss.
    assert.deepEqual(await score(1),cold)
    table.push({name:task.name,recovery:task.recovery,...cold})
  }
  assert.equal(samples.length,tasks.length)
  assert(usage.cold.requests>=tasks.length)
  assert.equal(usage.repeat.requests,0,"Unexpected repeat requests")
  assert.equal(samples[2]!.key,samples[8]!.key)
  assert.equal(samples[3]!.key,samples[9]!.key)
  console.table(table)
  console.log({
    invitedRecoveries:table.filter(t=>t.recovery && t.review).length,
    invitedControls:table.filter(t=>!t.recovery && t.review).length,
    cold:usage.cold, repeat:usage.repeat
  })
}
if (live) {
  const env = process.env
  assert(env.LINT_ANYTHING_ENDPOINT===url && env.LINT_ANYTHING_MODEL===model &&
    env.LINT_ANYTHING_API_KEY && !env.LINT_ANYTHING_SECONDARY_MODEL)
  await withModel(measure,60000)
  await Bun.write(file,JSON.stringify(samples,null,2)+"\n")
} else await measure()
