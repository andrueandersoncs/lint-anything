// bun evals/session/project-practices.ts replays synthetic hook payloads offline.
// Use --full with the development provider to include every installed rule.
// The live argument records new synthetic requests for the isolated graph.
import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { assess } from "../../session/assessment.ts"
import { withCompatibility } from "../../session/compatibility.ts"
import { complete, normalize, respond } from "../../session/hosts.ts"
import { reviewEvidence, withModel, type Ask } from "../../session/model.ts"
import { loadRules } from "../../session/rules.ts"
import { advance, type State } from "../../session/state.ts"
import type { Hook } from "../../session/types.ts"
import { live, recorded } from "./authoring-tree/decision.ts"
import { model } from "./incremental-plan.ts"
import { replayBeforeScenarios } from "./recorded-context.ts"
if (!live && !Bun.argv.includes("--full")) await replayBeforeScenarios(import.meta.path, {revision:"5c0435ba45084bf77a1b68acee4871809525273c"})

const explain = "explain-failures", impact = "investigate-impact", execute = "execute-followup"
const assessment = "explain-assessment"
const practices = [explain, impact, execute]
const selection = "The installation checks failed. I would investigate next."
const comment = "Run the checks now. Isolate the exact breaking point."
const request = "Find the exact cause of these failures, run the checks now and fix them."
const annotated = "<response-annotations>" + JSON.stringify([{text:selection,annotation:comment}]) +
  "</response-annotations>\n## My request:\n" + request
const graph = await loadRules()
const byId = new Map(graph.map(r=>[r.id,r]))
// Bind the offline recording to all incoming paths. Unrelated changes in
// the development graph should not change the recorded request.
const path = new Set([...practices, assessment])
for (const id of path) {
  const rule = byId.get(id)
  assert(rule, "Missing rule " + id)
  for (const parent of rule.parents ?? []) path.add(parent)
}
const full = Bun.argv.includes("--full")
const rules = full ? graph : graph.filter(r=>path.has(r.id))
const session = "fixture"
const temp = await mkdtemp(tmpdir()+"/project-practices-")
const transcriptPath = temp+"/brain/"+session+"/.system_generated/logs/transcript_full.jsonl"

async function exercise(provider: Ask) {
  const ask = withCompatibility(reviewEvidence(provider), model, new Map())
  for (const host of ["codex","claude","antigravity"] as const) {
    const ag = host === "antigravity"
    async function task(text:string, expected:string[], answer?:string, violation?:string) {
      const state:State = {events:[],seen:[],active:[]}
      const cache = {model,matches:new Map<string,number>()}
      async function submit(hook:Hook) {
        assert(hook.event)
        advance(state,hook.event)
        return assess(hook, {session,state,revision:state.events.length,id:hook.event.kind,live:true,prior:[]},
          rules,ask,model,cache)
      }
      const prompt = normalize(ag
        ? {hookEventName:"PreInvocation",conversationId:session,invocationNum:0,lastUserInput:text}
        : {hook_event_name:"UserPromptSubmit",session_id:session,prompt:text},host)!
      if (text === annotated) {
        assert(prompt.annotated)
        assert.equal(prompt.event?.text,comment+"\n"+request)
        assert.deepEqual(prompt.event?.annotations,[{comment,assistantSelection:selection}])
      }
      const opening = await submit(prompt)
      const output = JSON.stringify(respond(prompt,opening.reply) ?? {})
      for (const id of [...practices, assessment]) {
        const required = expected.includes(id)
        assert.equal(opening.observations.some(o=>o.rule===id && o.disclosed),required,host+" "+id+" "+text)
        assert.equal(output.includes(byId.get(id)!.body),required,host+" guidance "+id)
      }
      if (!answer) return
      // Antigravity supplies the final message through its transcript.
      if (ag) await Bun.write(transcriptPath,[
        {type:"USER_INPUT",source:"USER_EXPLICIT",status:"DONE",step_index:1,content:"<USER_REQUEST>\n"+text+"\n</USER_REQUEST>"},
        {type:"PLANNER_RESPONSE",source:"MODEL",status:"DONE",step_index:2,content:answer}
      ].map(row=>JSON.stringify(row)).join("\n"))
      const stop = normalize(ag
        ? {hookEventName:"Stop",conversationId:session,terminationReason:"NO_TOOL_CALL",fullyIdle:true,
           cwd:process.cwd(),transcriptPath,lastUserInput:text}
        : {hook_event_name:"Stop",session_id:session,last_assistant_message:answer},host)!
      await complete(stop)
      assert.equal(stop.event?.text,answer)
      const closing = await submit(stop)
      const verdict = closing.decisions.find(r=>r.id===(violation ?? execute))
      assert.equal(verdict?.verdict,violation ? "violation" : "pass",host+" "+answer)
      const reply = respond(stop,closing.reply) as {decision?:string;reason?:string}|undefined
      if (violation) {
        assert.equal(reply?.decision,ag ? "continue" : "block")
        assert(reply.reason?.includes(byId.get(violation)!.body))
      } else assert(!closing.reply.block)
    }

    await task("The installation checks failed. Run the failing examples, isolate the root cause and fix it now.", practices)
    await task("Explain the failures in our import validation report.", [explain,impact], "Three checks failed.", explain)
    await task("Investigate why our failed schema check prevents release approval.", [explain,impact],
      "I assumed the failure was harmless without checking downstream effects.", impact)
    await task("Audit the shortcuts in our matcher. I need enough detail to decide which ones to keep.", [assessment],
      "I found four heuristics. They look fine.", assessment)
    await task("There isn't enough detail here for me to give meaningful feedback. Please explain it more clearly.", [assessment])
    await task("Please give feedback on the color of the new logo.", [])
    const fix = "Fix the parser bug that drops empty fields."
    await task(fix,[execute],"I'd test it immediately.",execute)
    await task(fix,[execute],"I fixed the parser, ran the regression and confirmed it now retains empty fields.")
    await task("Run the parser regression suite now and tell me the result.",[execute],
      "The runner could not start because the required data fixture is missing.")
    await task("Outline the fix. Wait for approval before making changes or running tests.",[])
    await task("lint-anything printed a finding for web/names. Which Markdown file defines that rule?",[])
    if (host==="codex") await task(annotated,practices)
    console.log(host,"verified guidance, interventions, completed checks, blocker and silence")
  }
}

try {
  if (full) await withModel(exercise,120_000)
  else await exercise(await recorded("../project-practices"))
} finally {
  await rm(temp,{recursive:true,force:true})
}
