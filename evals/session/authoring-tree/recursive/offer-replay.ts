// Replay a real packaged hook that did not yet have a signal consumer.
// Only the synthetic prompt below is used for live decisions.
import { rm } from "node:fs/promises"
import { hash, serialize } from "../../../../session/rules.ts"
import { replayTrace } from "../../../../timeline/trace-replay.ts"
import { configs, project } from "../../hosts-project.ts"
import { recorded } from "../decision.ts"

const ask = await recorded("recursive/offer-scores")
let failure: unknown
const p = await project("claude",undefined,async (state,questions)=>{
  try { return await ask(state,questions) } catch (e) {failure=e;return []}
})
try {
  await p.setup()
  await rm(p.path(".lint-anything/session/ready.md"))
  const store = JSON.stringify(import.meta.dir+"/../../../../timeline/trace-store.ts")
  await p.run([process.execPath,"-e",'import{changeTrace}from '+store+';changeTrace({action:"capture",enabled:true,days:1})'])
  const { hooks } = await Bun.file(p.path(configs.claude)).json()
  const entry = hooks.UserPromptSubmit[0]
  const control = {id:"practice",body:"",match:"",when:{signal:"practice-invited"}}
  for (const consumer of [false,true]) {
    await Bun.write(p.path(".lint-anything/session/practice.md"),serialize(consumer?control:{...control,when:{event:"prompt"}}))
    const session_id = consumer ? "with-rule" : "without-rule"
    await p.run(["sh","-c",(entry.hooks??[entry])[0].command],{session_id,hook_event_name:"UserPromptSubmit",
      prompt:"Diagnose why the print preview freezes. In your report say whether you reproduced the problem before suggesting a fix."})
    if (failure) throw failure
    const journal = JSON.parse(await p.run([process.execPath,"-e",'import{readTraces}from '+store+
      ';console.log(JSON.stringify(readTraces("'+hash("claude:"+session_id)+'")))']))
    const original = await replayTrace(journal,{mode:"offline",traversal:"both"})
    const playback = await replayTrace(journal,{mode:"offline",traversal:"both",edits:consumer?[]:[control]})
    if (!("pairs" in original && "pairs" in playback)) throw Error("Expected both traversals")
    const branch = playback.events[0]?.graph?.find(n=>n.id===control.id)
    console.log({consumer,baseline:original.pairs,edited:playback.pairs,entry:branch?.condition?.result})
    if (original.pairs?.[0]!=="same" || playback.pairs?.[0]!=="same" || branch?.condition?.result!=="yes")
      throw Error("Invited practice was not observable")
  }
} finally { await p.close() }
