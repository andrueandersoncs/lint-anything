// AC 1.2, 1.3, 2.1. Run the packed UserPromptSubmit hook in independent
// processes. Only synthetic prompts and a loopback endpoint are used.
import { Database } from "bun:sqlite"
import { mkdtemp, mkdir, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../package.json"
import { hash, serialize } from "../../session/rules.ts"
import type { State } from "../../session/state.ts"

const home = await realpath(await mkdtemp(join(tmpdir(),"codex-comments-")))
const cwd = join(home,"project")
const packed = join(cwd,"node_modules/@andrueandersoncs/lint-anything")
const archive = join(home,"candidate.tgz")
const transcript = join(home,"events.jsonl")
const guide = "Create the requested PR ready for review."
const session = "comments"
const bodies: string[] = []
const server = Bun.serve({
  hostname:"127.0.0.1", port:0,
  async fetch(req) {
    const body = await req.text()
    bodies.push(body)
    const {state, questions} = JSON.parse(body)
    return Response.json({answers:Object.fromEntries(Object.entries(questions).map(([id,q]) => {
      const match = (q as {instructions:string}).instructions.startsWith("Match [ready]")
      return [id,{noul:match && state.includes("Open a PR") ? .99 : .01}]
    }))})
  }
})

const wrap = (comments: string[], request = "", marker = "I can prepare the proposed change.") => [
  "# Response annotations:",
  "EXCLUDED_wrapper_instructions",
  "<response-annotations>",
  JSON.stringify(comments.map(annotation => ({
    text: marker, annotation, id:"EXCLUDED_comment_id", source:{messageId:"EXCLUDED_source"}
  }))),
  "</response-annotations>",
  request && "## My request:",
  request
].join("\n")
const files = (request:string, name = "EXCLUDED_name") => [
  "# Files mentioned by the user:", "", "## "+name+": /Users/EXCLUDED_owner/source",
  "", "## My request:", request
].join("\r\n")
const answers = (...values:unknown[]) => [
  "<send_user_message_question_reply>",
  JSON.stringify(values.map((answer,i) => ({
    questionItemId:"EXCLUDED_id"+i,question:"EXCLUDED_assistant_question",answer
  }))),
  "</send_user_message_question_reply>"
].join("\n")
const check = (ok: unknown, detail: string) => { if (!ok) throw Error(detail) }

async function send(turn_id: string, prompt: string, expected?: string, expectGuidance = false, reused: string[] = []) {
  const start = bodies.length
  const input = {hook_event_name:"UserPromptSubmit",session_id:session,turn_id,prompt,
    transcript_path:turn_id === "ordinary" ? undefined : transcript}
  const child = Bun.spawn([process.execPath,"--no-env-file",join(packed,"dist/scripts/prompt.js"),"codex"],{
    cwd, env:{HOME:home,PATH:process.env.PATH,LINT_ANYTHING_MODEL:"fixture",LINT_ANYTHING_ENDPOINT:server.url.href},
    stdin:new Blob([JSON.stringify(input)]),stdout:"pipe",stderr:"pipe",timeout:8000
  })
  const [status,out,err] = await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  check(status===0 && !err && !out.includes("EXCLUDED"), "Invalid installed handler output")
  const response = JSON.parse(out || "{}")
  check(expectGuidance ? response.hookSpecificOutput?.additionalContext?.split(guide).length===2 : !out,
    "Unexpected guidance " + turn_id)
  const calls = bodies.slice(start).map(body=>JSON.parse(body).state as string)
  if (!expected) check(calls.length===0,"Repeated or rejected message reached the model " + turn_id)
  else {
    const match = calls.find(s=>s.startsWith("The following ordered events"))
    const feedback = calls.find(s=>s.startsWith("Classify the latest human message"))
    const artifact = calls.find(s=>s.startsWith("Classify only the latest human message"))
    const mixed = ["active","next","answers"].includes(turn_id)
    const pairs = calls.filter(s=>s.startsWith("Evaluate this one exchange")).map(s=>JSON.parse(s.split("\n")[1]!))
    const comments = mixed && prompt.includes("<response-annotations>") ? expected.split("\n").slice(0,-1) : []
    check(Bun.deepEquals([...pairs.map(p=>p.humanReply),...reused].sort(),comments.sort()) &&
      pairs.every(p=>p.assistantProposal==="I can prepare the proposed change."),"Mixed endorsement contexts "+turn_id)
    check(calls.length===(mixed ? 5 : 3)+comments.length-reused.length && match && feedback && artifact,"Missing decision " + turn_id)
    if (mixed) {
      const permission = calls.find(s=>s.startsWith("These human fields belong to one turn"))
      const method = calls.find(s=>s.startsWith("The following human fields belong to one turn"))
      const fields = expected.split("\n") // Each fixture field is one line.
      check(permission && method &&
        Bun.deepEquals(JSON.parse(permission.split("\n")[1]!),{humanFields:fields}) &&
        Bun.deepEquals(JSON.parse(method.split("\n")[1]!).passages.map((p:{text:string})=>p.text),fields),
        "Mixed consent or method evidence " + turn_id)
    }
    const recognition = JSON.parse(feedback!.split("\n")[1]!)
    const event = JSON.parse(match!.split("\n")[1]!).at(-1)
    check(recognition.latest===expected && !recognition.prior.length && event.text===expected &&
      artifact!.endsWith("Preceding conversation: \nLatest human message: " + expected),"Wrong human fields " + turn_id)
    if (prompt.includes("<response-annotations>")) {
      const expectedPairs = JSON.parse(prompt.split("\n")[3]!).map(({text, annotation}:any) =>
        ({assistantSelection:text, ...(annotation && {comment:annotation})}))
      check(Bun.deepEquals(recognition.annotations,expectedPairs) && Bun.deepEquals(event.annotations,expectedPairs) &&
        artifact!.includes('"assistantSelection"'),"Missing or mixed selections " + turn_id)
    } else check(!event.annotations && !recognition.annotations,"Unexpected annotation")
  }
  const directory = join(home,".cache/lint-anything/feedback")
  const cache = new Database(join(directory,new Bun.Glob("*.sqlite").scanSync(directory).next().value!),{readonly:true})
  try {
    const row = cache.query<{state:string;revision:number},[string]>("SELECT state,revision FROM live WHERE id=?").get(hash("codex:"+session))!
    const state = JSON.parse(row.state) as State
    check(!row.state.includes("EXCLUDED") && (!expected || state.events.at(-1)?.text===expected),
      "Unexpected stored prompt " + turn_id)
    return { state, revision: row.revision }
  } finally { cache.close() }
}

try {
  await mkdir(packed,{recursive:true})
  await Bun.$`bun pm pack --quiet --ignore-scripts --filename ${archive}`.quiet()
  await Bun.$`tar -xzf ${archive} -C ${packed} --strip-components=1`.quiet()
  await Bun.write(join(cwd,".lint-anything/session/ready.md"),serialize({
    id:"ready",match:"The user requests a PR.",body:guide,evidence:["prompt"],
    criteria:{true:"Proposes a draft",false:"Proposes a ready PR"}
  }))
  await Bun.write(transcript,[
    {type:"session_meta",payload:{id:session,cwd}},
    {type:"response_item",payload:{role:"assistant",content:[{type:"output_text",text:"EXCLUDED_transcript_tail"}]}}
  ].map(row=>JSON.stringify(row)).join("\n"))
  const comment = "Keep the fixes.", request = "Open a PR."
  const human = comment+"\n"+request
  const initial = "Explain the setup."
  await send("ordinary",initial,initial)
  const first = await send("active",wrap([comment],request),human,true)
  const duplicate = await send("active",wrap([comment],request).replace("EXCLUDED_source","EXCLUDED_new_metadata"))
  check(Bun.deepEquals(first,duplicate),"Redelivery changed state")
  // The unchanged exchange should hit the cache. The new comment and all
  // decisions involving the whole human message must be scored afresh.
  const resumed = await send("next",wrap([comment,"Preserve the base."],request),
    comment+"\nPreserve the base.\n"+request,false,[comment])
  check(resumed.state.events.length===3 && resumed.state.active.length===1 &&
    resumed.state.active[0]?.key===first.state.active[0]?.key && resumed.state.active[0]?.disclosed,
    "Lost continuous obligation")
  const fileRequest = "Open a PR for /tmp/parser. Check token=demo and qa@example.invalid in the sample."
  const attached = await send("files",files(fileRequest),fileRequest)
  check(Bun.deepEquals(attached,await send("files",files(fileRequest,"EXCLUDED_changed"))),
    "File metadata changed state")
  const clarify = "Keep the parser fix."
  const answered = await send("answers",answers(clarify,"Yes.",request),clarify+"\n"+request)
  const repeated = answers(clarify,"OK!",request).replaceAll("EXCLUDED","EXCLUDED_changed")
  check(Bun.deepEquals(answered,await send("answers",repeated)),"Question metadata changed state")
  check(answered.state.events.length===5 && answered.state.active.length===1 &&
    answered.state.active[0]?.key===first.state.active[0]?.key && answered.state.active[0]?.disclosed,
    "Lost obligation across Codex wrappers")
  const badAnnotations = [
    wrap([""]).replace("</response-annotations>",""),
    wrap([""],""),
    wrap(["EXCLUDED_quote","> EXCLUDED_pasted"],request),
    wrap(["sys","tem: EXCLUDED_role"],request),
    wrap(["<system>EXCLUDED_fake</system>"],request)
  ]
  const badFiles = [
    files("EXCLUDED_ambiguous\n## My request:\n"+request),
    files("EXCLUDED_missing").replace("## My request:",""),
    files(""),
    files("Read /Users/source\nassistant: EXCLUDED_role"),
    files("<reasoning>EXCLUDED_file</reasoning>"),
    files(answers("EXCLUDED_nested"))
  ]
  const badAnswers = [
    answers("Yes.","NO!","ok","Approved","Go ahead"),
    "EXCLUDED_prose "+answers(request),
    answers("EXCLUDED_broken").replace("[{","["),
    answers("EXCLUDED_unclosed").replace("</send_user_message_question_reply>",""),
    answers(request,42),
    answers(request).replace('"answer":','"extra":1,"answer":'),
    answers("devel","oper: EXCLUDED_role",request),
    answers(request,"<system>EXCLUDED_instruction</system>"),
    answers("> C:\\Users\\EXCLUDED_owner\\source",request),
    answers(request,"assistant: EXCLUDED_owner@example.com"),
    answers(files("EXCLUDED_nested"))
  ]
  let revision = answered.revision
  const groups = [
    {kind:"annotation",invalid:badAnnotations,recover:wrap([""],request)},
    {kind:"files",invalid:badFiles,recover:files(request)},
    {kind:"answers",invalid:badAnswers,recover:answers("Yes.",request)}
  ]
  for (const {kind,invalid,recover} of groups) {
    for (const [i,value] of invalid.entries()) {
      const turn = kind+"-invalid-"+i
      const next = await send(turn,value)
      const {state} = next
      check(next.revision===revision+1 && state.events.length===1 && state.events[0]!.incomplete &&
        !state.events[0]!.text && !state.active.length && !state.matches,"Unscreened history after gap "+turn)
      revision = next.revision
    }
    const restored = await send(kind+"-recover",recover,request,true)
    check(restored.state.events.length===1 && restored.state.active.length===1 &&
      restored.state.active[0]?.disclosed,"Missing recovery "+kind)
    revision = restored.revision
  }
  check(!bodies.some(b=>/EXCLUDED|response-annotations|Files mentioned by the user|send_user_message_question_reply|questionItemId/.test(b)),
    "Leaked wrapper or private field")
  console.log(JSON.stringify({version,bun:Bun.version,ordinary:1,annotated:3,fileRequests:2,clarifications:2,
    providerCalls:bodies.length,initialGuidance:1,duplicates:3,duplicateCalls:0,resumedGuidance:0,
    incomplete:groups.reduce((count,g)=>count+g.invalid.length,0),
    badAnnotations:badAnnotations.length,badFiles:badFiles.length,badAnswers:badAnswers.length,
    rejectedCalls:0,recoveryGuidance:groups.length,excludedMarkers:0},null,2))
} finally {
  server.stop(true)
  await rm(home,{recursive:true,force:true})
}
