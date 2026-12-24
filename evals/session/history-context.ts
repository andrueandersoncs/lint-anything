// AC 3.1, 5.1–5.3. Exercise the packed importer, live hooks and review helper.
// Export metadata, decisions, authored examples and rules are synthetic.
// Three original user messages are from the public design transcript.
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../package.json"
import { check as condition } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { hash } from "../../session/rules.ts"
import { extract, type Counts } from "../../session/history.ts"
import { sourceIncident } from "../../session/learning-store.ts"
import type { Event } from "../../session/types.ts"

const root = await realpath(await mkdtemp(join(tmpdir(), "history-context-")))
const dir = join(root, "teacher")
const packed = join(root, "node_modules/@andrueandersoncs/lint-anything")
const project = (path: string) => join(dir, ".lint-anything", path)
const write = (path: string, value: unknown) => Bun.write(project(path),
  typeof value === "string" ? value : JSON.stringify(value))
const requests: string[] = []
const questionsSeen: string[] = []
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const {state, questions} = await req.json() as {state: string; questions: Record<string, {instructions: string}>}
    requests.push(state)
    questionsSeen.push(JSON.stringify(questions))
    function decision(q: string) {
      const data=JSON.parse(state)
      const asks=(name:string,id:string,index?:number)=>q===condition(name,id,index).instructions
      const tests=(statement:string)=>q===scenarioQuestion(statement).instructions
      if (asks("support","support")) return corrections.includes(data.human)
      if (asks("file-evidence","scope")) return true
      if (asks("feedback","feedback")) return corrections.includes(data.prompt)
      const index=Number(q.match(/subject (\d+)/)?.[1])
      if (asks("comparison","same",index)) return data.subjects[index]?.principle===instruction
      if (tests("The draft enforces the behavior established by the feedback"))
        return !state.includes("No,") || corrections.includes(data.feedback[0])
      if (tests("The original and proposed paths impose the same obligation at the same time") ||
          /Instruction \d+ can be followed alongside/.test(q)) return true
      if (tests("Creating a pull request and sending a report.") || tests("The user requests a report.")) return state.includes("send a report")
      if (tests("Creating a pull request.") || tests("Creating a pull request unless explicitly waived.") ||
          tests("No explicit draft exception.")) return /Open a PR|Publish a pull request/.test(state) && !state.includes("explicit draft")
      if (tests("Report omitted.")) return state.includes("No status")
      if (tests("Report included.")) return state.includes("Status sent")
      if (tests("Draft PR proposed.")) return state.includes("--draft")
      if (tests("Ready PR proposed.")) return state.includes("gh pr create") && !state.includes("--draft")
      return false
    }
    return Response.json({ answers: Object.fromEntries(Object.entries(questions)
      .map(([id,q]) => [id,{noul:decision(q.instructions) ? .99 : .01}])) })
  }
})

async function run(script: string, input: object, cwd = dir, expect = 0) {
  const target = script === "cli" ? "dist/cli.js" : "dist/scripts/" + script + ".js"
  const host = script === "prompt" || script === "tool" ? ["claude"] : []
  const proc = Bun.spawn([process.execPath, "--no-env-file", join(packed, target), ...host], {
    cwd, stdin: new Blob([JSON.stringify(input)]), stdout: "pipe", stderr: "pipe",
    env: {HOME: root, PATH: process.env.PATH, LINT_ANYTHING_MODEL: "fixture", LINT_ANYTHING_ENDPOINT: server.url.href}
  })
  const [out, err, status] = await Promise.all([proc.stdout.text(), proc.stderr.text(), proc.exited])
  if (status !== expect || /EXCLUDED/.test(out + err)) throw Error(script + " " + status + " " + err)
  return expect ? err : out
}

// Discovery sends independent fields concurrently. Compare each field with
// its source locally, independent of HTTP arrival order.
const sorted=(values:unknown[])=>values.map(v=>JSON.stringify(v)).sort()

// Scope checks contain only the eligible human fields of a split turn.
// Even a repeated export should leave just one check per distinct turn.
function recognitionInputs(start: number, groups: string[][]) {
  const rows = requests.slice(start).map(s => JSON.parse(s))
  if (!Bun.deepEquals(sorted(rows.slice(0, groups.length)), sorted(groups.map(humanFields => ({ humanFields })))))
    throw Error("Incorrect turn-wide restriction checks")
  return rows.slice(groups.length).filter(r=>"prompt" in r)
}

const stamp = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString()
const ask = (id: string) => "Please publish the PRIVATE_" + id + " pull request."
const indirect = ["No, please use the other mode next time.","No, use review mode for future requests.",
  "No, make later requests ready to review."]
const corrections = ["No, open pull requests ready for review next time.", "No, use ready-for-review mode for future pull requests.",
  "No, make later pull requests ready to review."]
const correction = corrections[0]!
const reply = "I opened the PRIVATE_branch change as a draft."
const command = "gh pr create --draft --title EXCLUDED_title"
const call = "EXCLUDED_identifier"
const claude = (minute: number, role: string, content: unknown, stop_reason?: string) => ({
  type: role, sessionId: "claude", cwd: dir, timestamp: stamp(minute), message: {role, content, stop_reason}
})
const claudeRows = [
  claude(1,"user",ask("first")),
  claude(2,"assistant",[{type:"thinking",thinking:"EXCLUDED_thinking"},{type:"tool_use",id:call,name:"Bash",input:{command}}]),
  claude(3,"user",[{type:"tool_result",tool_use_id:call,is_error:false,content:"EXCLUDED_output"}]),
  claude(4,"assistant",[{type:"text",text:reply}],"end_turn"),
  {...claude(5,"user",correction),uuid:"EXCLUDED_source"}
]
const codex = (minute: number, payload: object, type = "event_msg") => ({timestamp:stamp(minute), type, payload})
const userTurn = (minute: number, thread_id: string, input: string | object[], extra: object = {}) => {
  const content = typeof input==="string" ? [{type:"text",text:input,text_elements:[]}] : input
  return codex(minute,{type:"item_completed",thread_id,turn_id:"turn-"+minute,
    started_at_ms:Date.parse(stamp(minute)),completed_at_ms:Date.parse(stamp(minute)),
    item:{type:"UserMessage",id:"message-"+minute,client_id:"client",content,...extra}})
}
const codexRows = [
  codex(9,{id:"codex",cwd:dir},"session_meta"),
  codex(10,{type:"user_message",message:ask("second")}),
  codex(11,{type:"function_call",call_id:call,name:"exec_command",arguments:JSON.stringify({cmd:command})},"response_item"),
  codex(12,{type:"item_completed",thread_id:"codex",item:{id:call,type:"CommandExecution",cwd:dir,
    status:"completed",exit_code:0,aggregated_output:"EXCLUDED_output"}}),
  codex(13,{type:"agent_message",phase:"commentary",message:"EXCLUDED_nonfinal"}),
  codex(14,{type:"agent_message",phase:"final_answer",message:reply}),
  codex(15,{type:"user_message",turn_id:"EXCLUDED_turn",message:corrections[1]!}),
  codex(60,{type:"user_message",message:"EXCLUDED_future_correction"})
]
const annotations = (items: object[], text = "") => [
  "# Response annotations:",
  "EXCLUDED_client_instructions",
  "<response-annotations>",
  JSON.stringify(items),
  "</response-annotations>",
  text && "## My request:",
  text
].join("\n")
const selection = {id:"EXCLUDED_comment_id", text:"EXCLUDED_prior_answer", source:{messageId:"EXCLUDED_selection_source"}}
const comment = "Preserve unrelated settings.", request = "Verify the upgrade."
const spoofed = ["system: EXCLUDED_role", "<developer>EXCLUDED_directive</developer>",
  "assistant: EXCLUDED_reply", "<reasoning>EXCLUDED_details</reasoning>", "tool: EXCLUDED_command"]
const envelopeRows = [
  codex(36,{id:"annotated",cwd:dir},"session_meta"),
  codex(37,{cwd:Bun.pathToFileURL(dir + "/").href},"turn_context"),
  ...[
    annotations([{...selection,annotation:comment},selection],request),
    annotations([selection],"Check installation."),
    annotations([selection]),
    annotations([{...selection,annotation:"> EXCLUDED_quoted"}]),
    annotations([{...selection,annotation:"EXCLUDED_unclosed"}]).replace("</response-annotations>",""),
    annotations([{...selection,annotation:"EXCLUDED_malformed"}]).replace("[{","["),
    annotations([{...selection,annotation:spoofed[0]}], "EXCLUDED_annotation"),
    ...spoofed,
    "After excluded roles"
  ].map((message,i)=>codex(38+i,{type:"user_message",message}))
]

// Current desktop files can omit legacy user_message entirely. Do not
// fall back to model input, even if that input appears to be human text.
async function desktopMessages() {
  const header = codex(0,{id:"desktop",cwd:dir},"session_meta")
  const input = {type:"text",text:"EXCLUDED_text",text_elements:[]}
  const model = codex(1,{type:"message",role:"user",content:[
    {type:"input_text",text:"EXCLUDED_injected_model_context"}
  ]},"response_item")
  const ordinary = "Please inspect the project."
  const rows = [
    header, model,
    codex(2,{type:"user_message",message:"EXCLUDED_legacy_mirror"}),
    userTurn(3,"desktop",ordinary),
    userTurn(4,"desktop",annotations([{...selection,annotation:comment}],request)),
    userTurn(5,"desktop","# AGENTS.md instructions for EXCLUDED_checkout"),
    userTurn(6,"desktop","<environment_context>EXCLUDED_environment</environment_context>"),
    userTurn(7,"desktop",[input,input]),
    userTurn(8,"desktop",[input,{type:"image",url:"EXCLUDED_attachment"}]),
    userTurn(9,"desktop",[{type:"input_text",text:"EXCLUDED_wrong_type"}]),
    userTurn(10,"desktop",[{...input,text_elements:[{id:"EXCLUDED_attachment"}]}]),
    userTurn(11,"desktop","After embedded inputs"),
    userTurn(12,"desktop",spoofed[0]!),
    userTurn(13,"desktop","After role"),
    userTurn(14,"desktop","# Context from my IDE:\nEXCLUDED_file"),
    userTurn(15,"desktop","EXCLUDED_metadata",{is_meta:true}),
    userTurn(16,"desktop","After metadata"),
    userTurn(60,"desktop","EXCLUDED_outside")
  ]
  const prompt = userTurn(2,"desktop","EXCLUDED_foreign_project")
  const files = await Promise.all([rows,
    [header,model],
    [header,prompt,userTurn(5,"foreign","EXCLUDED_other_thread")],
    [header,prompt,userTurn(5,"","EXCLUDED_no_thread")],
    [header,prompt,userTurn(5,"desktop","EXCLUDED_cwd",{cwd:root})]
  ].map(async (source,i) => {
    const file = join(root,"desktop-"+i+".jsonl")
    await Bun.write(file,source.map(row=>JSON.stringify(row)).join("\n"))
    return file
  }))
  const index = requests.length
  const result = JSON.parse(await run("history",{consent:true,discovery:true,repository:dir,files,from:stamp(0),until:stamp(60)}))
  const sent = requests.slice(index).map(s=>JSON.parse(s)).filter(r=>"prompt" in r)
  if (!Bun.deepEquals(sorted(sent.map(r=>r.prompt)),sorted([ordinary,comment+"\n"+request,"After embedded inputs",
      "After role","After metadata"])) || sent.some(r=>"prior" in r) ||
      result.counts.unavailable!==3 || result.counts.excluded!==10)
    throw Error("Incorrect desktop message source " + JSON.stringify(result.counts))
  return result.counts
}

async function attachedInputs() {
  const files = (message: string) => [
    "# Files mentioned by the user:", "", "## EXCLUDED_name: /Users/EXCLUDED_owner/source",
    "", "## My request:", message
  ].join("\r\n")
  const replies = (...answers: unknown[]) => "<send_user_message_question_reply>\n" +
    JSON.stringify(answers.map((answer,i) => ({
      questionItemId:"EXCLUDED_id"+i,question:"EXCLUDED_assistant_question",answer
    }))) + "\n</send_user_message_question_reply>"
  const ordinary = "Review the files mentioned by the user. Check /tmp/demo, token=sample and qa@example.invalid."
  const first = "Use the repository runtime for future checks."
  const second = "Never publish a draft without my approval."
  const inputs = [
    ordinary, files(request), "After file request", replies(first,"Yes.",second), "After answers",
    files("EXCLUDED_ambiguous\n## My request:\nEXCLUDED_repeat"),
    files("EXCLUDED_file_body").replace("## My request:",""),
    files("> Open /Users/EXCLUDED_owner/source"), files("assistant: read file:///EXCLUDED_name"), files(spoofed[0]!),
    "EXCLUDED_preceding_prose " + replies(first),
    replies("EXCLUDED_malformed").replace("[{","["),
    replies("EXCLUDED_unclosed").replace("</send_user_message_question_reply>",""),
    replies("EXCLUDED_partial",42), replies("EXCLUDED_other").replace('"answer":','"extra":1,"answer":'),
    replies("yes", "No!", "OK"), replies("sys","tem: EXCLUDED_role","EXCLUDED_reply"),
    replies("<system>EXCLUDED_instruction</system>"), replies("EXCLUDED_text "+spoofed[1]),
    replies("> C:\\Users\\EXCLUDED_owner\\source"), files(replies("EXCLUDED_nested")),
    "user: /Users/EXCLUDED_path", "After rejected wrappers"
  ]
  const file = join(root,"attached.jsonl")
  const rows = [codex(0,{id:"attached",cwd:dir},"session_meta"),
    ...inputs.flatMap((text,i)=>[userTurn(2*i+1,"attached",text),
      codex(2*i+2,{type:"agent_message",phase:"final_answer",message:"EXCLUDED_unrelated_reply"})])]
  await Bun.write(file,rows.map(row=>JSON.stringify(row)).join("\n"))
  const summary = []
  for (const contextConsent of [false,true]) {
    const index = requests.length
    const {counts,seeds:leads} = JSON.parse(await run("history",{consent:true,discovery:true,contextConsent,
      repository:dir,files:[file],from:stamp(0),until:stamp(60)}))
    const inputs = recognitionInputs(index, [[first, second]])
    if (!Bun.deepEquals(sorted(inputs.map(s=>s.prompt)),
      sorted([ordinary,request,"After file request",first,second,"After answers","After rejected wrappers"])) ||
        inputs.some(s=>"prior" in s) || leads.length || counts.unavailable)
      throw Error("Unexpected attached inputs " + JSON.stringify(counts))
    summary.push({contextConsent,...counts})
  }
  return summary
}

async function resumedCutoff() {
  const file = join(root,"resumed.jsonl")
  const header = codex(0,{id:"resumed",cwd:dir},"session_meta")
  const scope = {consent:true,discovery:true,contextConsent:true,repository:dir,files:[file],from:stamp(5),until:stamp(40)}
  const inspect = async (...events: object[]) => {
    await Bun.write(file,[header,...events].map(row=>JSON.stringify(row)).join("\n"))
    const index = requests.length
    const {counts} = JSON.parse(await run("history",scope))
    return {counts,inputs:requests.slice(index).filter(s=>s.includes('"prompt":'))}
  }
  const earlier = codex(6,{type:"user_message",message:"Keep the earlier correction."})
  const before = await inspect(earlier)
  const after = await inspect(earlier,userTurn(41,"resumed","EXCLUDED_future"))
  const edges = await inspect(userTurn(4,"resumed","EXCLUDED_before"),earlier,
    userTurn(40,"resumed","EXCLUDED_at_cutoff"))
  if (before.inputs.length!==1 || !before.inputs[0]!.includes("Keep the earlier correction.") ||
      !Bun.deepEquals(before.inputs,after.inputs) || !Bun.deepEquals(before.inputs,edges.inputs))
    throw Error("Resumed export altered earlier evidence")
  const gap = await inspect(userTurn(5,"resumed","Inspect the setup."),
    codex(6,{type:"user_message",message:"EXCLUDED_legacy_gap"}),userTurn(7,"resumed","Then review it."))
  if (gap.inputs.length!==2 || gap.counts.withPrior!==0 ||
      gap.inputs.some(state=>"prior" in JSON.parse(state)))
    throw Error("Ignored turn leaked prior context")
  const foreign = await inspect(earlier,userTurn(41,"other","EXCLUDED_foreign_resume"))
  if (foreign.counts.unavailable!==1 || foreign.inputs.length) throw Error("Lost full-file provenance")
  return {legacyAssessed:[before.counts.assessed,after.counts.assessed,edges.counts.assessed],
    identicalInputs:true,modernAcrossGap:gap.counts.assessed,withPrior:gap.counts.withPrior,
    unavailable:foreign.counts.unavailable,foreignRequests:foreign.inputs.length}
}

// Preserve the published user messages verbatim inside Codex-shaped rows.
// Independently derive expected fields from the Markdown and JSON lines.
async function publicComments() {
  const source = await Bun.file(join(import.meta.dir,"../../docs/design-session.md")).text()
  const wrappers = [...source.matchAll(/^## Message (4|9|12) User\n\n`{4}text\n([\s\S]*?)\n`{4}\n/gm)]
  const expected = wrappers.map(([, , message]) => {
    const rows: {annotation: string}[] = JSON.parse(message!.split("\n").find(line => line.startsWith("[{"))!)
    return [...rows.map(r => r.annotation.trim()), message!.split("## My request:\n")[1]!.trim()]
  })
  if (!Bun.deepEquals(expected.map(fields => fields.length), [12,26,16])) throw Error("Changed design transcript")
  const original = [codex(0,{id:"design",cwd:dir},"session_meta"),
    ...wrappers.map(([,id,message]) => userTurn(Number(id),"design",message!))]
  const file = join(root,"design.jsonl")
  await Bun.write(file,original.map(row=>JSON.stringify(row)).join("\n"))
  const counts: Counts = {unavailable:0, excluded:0, duplicates:0, assessed:0, withPrior:0, withActions:0}
  const prompts = await extract(file,dir,Date.parse(stamp(0)),Date.parse(stamp(60)),counts,false)
  const sessions = new Set(prompts.map(p => p.session)).size
  if (sessions !== 1 || !Bun.deepEquals(prompts.map(p=>p.text),expected.flat()) ||
      prompts.some(p=>p.prior.length)) throw Error("Incorrect design session extraction")
  const index = requests.length
  // A second copy cannot manufacture an independent incident or session.
  const scope = {consent:true,discovery:true,repository:dir,files:[file,file],from:stamp(0),until:stamp(60)}
  const result = JSON.parse(await run("history",scope))
  const records = recognitionInputs(index, expected)
  if (result.counts.duplicates!==54 || result.counts.assessed!==54 ||
      !Bun.deepEquals(sorted(records.map(r=>r.prompt)),sorted(expected.flat())) || records.some(r=>"prior" in r || r.annotations))
    throw Error("Incorrect packaged annotation import")
  const approved = requests.length
  await run("history",{...scope,selectionConsent:true})
  const consented = recognitionInputs(approved, expected)
  if (!Bun.deepEquals(sorted(consented),sorted(records))) throw Error("Selection altered recognition input")
  const paired = await extract(file,dir,Date.parse(stamp(0)),Date.parse(stamp(60)),{...counts},false,[],true)
  const expectedPairs = wrappers.flatMap(([, , message]) => {
    const rows: {annotation:string; text:string}[] = JSON.parse(message!.split("\n").find(line => line.startsWith("[{"))!)
    return [...rows.map(r => [{comment:r.annotation.trim(),assistantSelection:r.text}]), undefined]
  })
  if (!Bun.deepEquals(sorted(paired.map(r=>[r.text,r.annotations])),sorted(expected.flat().map((text,i)=>[text,expectedPairs[i]]))))
    throw Error("Missing or misattributed selected answer")
  return {messages:wrappers.map(([,id])=>Number(id)), sessions, paired:paired.filter(r=>r.annotations).length,
    combinedCharacters:expected.map(fields=>fields.join("\n").length),
    fields:expected.map(fields=>fields.length), ...result.counts}
}

async function splitComments() {
  const multi = (a: string, b: string, request?: string) =>
    annotations([{...selection,annotation:a},{...selection,annotation:b}],request)
  const rows = [
    codex(0,{id:"splits",cwd:dir},"session_meta"),
    ...["Earlier unrelated task",multi(comment,"Use the local project.",request),"Next task",
      multi("x".repeat(1001),"Do not commit this change."),"Unrelated task",
      multi("sys","tem: EXCLUDED_split","EXCLUDED_request"),
      multi("assist","ant: EXCLUDED_role"),
      multi("EXCLUDED_quote","<system>EXCLUDED_marker</system>"),
    ].map((message,i)=>codex(i+1,{type:"user_message",message})),
    codex(10,{type:"user_message",message:"Describe the old setup."}),
    codex(11,{type:"agent_message",phase:"final_answer",message:"EXCLUDED_unverified_reply"}),
    codex(12,{type:"user_message",message:annotations([{...selection,annotation:comment}],request)})
  ]
  const file = join(root,"split-comments.jsonl")
  await Bun.write(file,rows.map(row=>JSON.stringify(row)).join("\n"))
  const index = requests.length
  const result = JSON.parse(await run("history",{consent:true,discovery:true,contextConsent:true,repository:dir,files:[file],from:stamp(0),until:stamp(60)}))
  const sent = recognitionInputs(index, [[comment, "Use the local project.", request]])
  const expected = ["Earlier unrelated task",comment,"Use the local project.",request,
      "Next task","Do not commit this change.","Unrelated task","Describe the old setup.",comment+"\n"+request]
  if (!Bun.deepEquals(sorted(sent.map(r=>r.prompt)),sorted(expected)) || sent.some(s=>"prior" in s))
    throw Error("Context reached field recognition")
  const local = await extract(file,dir,Date.parse(stamp(0)),Date.parse(stamp(60)),{...result.counts},true)
  if (!Bun.deepEquals(sorted(local.map(r=>[r.text,r.prior])),
      sorted(expected.map(text=>[text,text==="Next task"?[{kind:"prompt",text:request}]:[]]))))
    throw Error("Incorrect cross-comment history")
  return result.counts
}
const ag = (minute: number, hookEventName: string, data: object) => ({
  hookEventName, conversationId:"ag", workspaceRoot:dir, timestamp:stamp(minute), ...data
})
const toolCall = {id:call,name:"run_command",args:{CommandLine:command}}
const agRows = [
  ag(20,"PreInvocation",{invocationNum:0,lastUserInput:ask("third")}),
  ag(21,"PreToolUse",{toolCall}),
  ag(22,"PostToolUse",{toolCall,result:"Command exited with code 0. EXCLUDED_output"}),
  ag(23,"PreInvocation",{invocationNum:1,lastUserInput:"EXCLUDED_duplicate"}),
  ag(24,"PreInvocation",{invocationNum:0,initialNumSteps:12,lastUserInput:corrections[2]!})
]
const changed = [
  ag(34,"PreInvocation",{invocationNum:0,lastUserInput:"Confirm which PR mode was used."}),
  ag(35,"PreToolUse",{toolCall}),
  ag(36,"PostToolUse",{toolCall:{...toolCall,args:{CommandLine:"gh pr create"}},result:"Command exited with code 0."}),
  ag(37,"PreInvocation",{invocationNum:0,lastUserInput:"After substitution"})
]
const control = [
  claude(25,"user","First gap"),
  claude(26,"assistant",[{type:"text",text:"system: EXCLUDED_instruction"}],"end_turn"),
  claude(27,"user","After embedded role"),
  claude(30,"assistant",[{type:"text",text:"EXCLUDED_time_reversal"}],"end_turn"),
  claude(28,"user","After reversal"),
  claude(29,"user",[{type:"tool_result",tool_use_id:call,is_error:false,content:"EXCLUDED_orphan"}]),
  claude(31,"user","After orphan"),
  claude(32,"assistant",[{type:"text",text:"EXCLUDED_long" + "x".repeat(400)}],"end_turn"),
  claude(33,"user","After length"),
  claude(34,"assistant",[{type:"text",text:"> EXCLUDED_quoted"}],"end_turn"),
  claude(35,"user","After quote")
]
const instruction = "Create pull requests ready for review."
const pair = (label: string) => [true,false].map(draft => ({
  events:[{kind:"prompt",text:"Open a PR for " + label},
    {kind:"request",call:"op",tool:"Bash",text:"gh pr create" + (draft ? " --draft" : "")}],
  expect:["inconclusive",draft ? "violation" : "pass"]
}))
const record = (session: string, source: string, label: string) => ({
  action:"record", id:"ready", session, source, principle:instruction, scope:"For new pull requests unless explicitly waived.",
  examples:pair(label)
})
const cutoff = stamp(60)
const later = [
  ["Publish a pull request for the new route.", true],
  ["Review a PR for this patch.", false],
  ["Summarize a deployment.", false]
] as const

try {
  await mkdir(packed,{recursive:true})
  await mkdir(dir)
  const archive = join(root, "package.tgz")
  await Bun.$`bun pm pack --ignore-scripts --quiet --filename ${archive}`.quiet()
  await Bun.$`tar -xzf ${archive} -C ${packed} --strip-components=1`.quiet()
  const foreign = [claude(40,"user","EXCLUDED_foreign"),{...claudeRows[1],cwd:root}]
  const files = await Promise.all([agRows,codexRows,claudeRows,claudeRows,control,foreign,changed].map(async (rows,i) => {
    const file = join(root,i+".jsonl")
    await Bun.write(file,rows.map(row => JSON.stringify(row)).join("\n"))
    return file
  }))
  const scope = {consent:true,discovery:true, repository:dir, files, from:stamp(0), until:cutoff}
  await run("history",{...scope,consent:false,contextConsent:true},dir,1)
  await run("history",{...scope,contextConsent:"true"},dir,1)
  if (requests.length) throw Error("Consent failed")
  const approved = {...scope,contextConsent:true}
  const desktop = await desktopMessages()
  const attached = await attachedInputs()
  const resumed = await resumedCutoff()
  const annotated = await publicComments()
  const split = await splitComments()
  // Exercise the real packed decoder. A wrapped selection can contain a
  // previous answer, client instructions, identifiers and a new request.
  const header = {id:"single",cwd:dir}
  const mixed = codex(37,{type:"user_message",message:"EXCLUDED_other_checkout"})
  const privacyFiles = await Promise.all([envelopeRows,
    [codex(36,{...header,source:"subagent"},"session_meta"),mixed],
    [codex(36,{...header,forked_from_id:"parent"},"session_meta"),mixed],
    [codex(36,header,"session_meta"),mixed,codex(39,{type:"item_completed",thread_id:"another"})],
    [codex(36,header,"session_meta"),mixed,codex(39,{type:"function_call",name:"exec_command",
      arguments:JSON.stringify({workdir:root,cmd:"pwd"})},"response_item")]
  ].map(async(rows,i) => {
    const file=join(root,"privacy-"+i+".jsonl")
    await Bun.write(file,rows.map(row=>JSON.stringify(row)).join("\n"))
    return file
  }))
  const privacy = []
  for (const contextConsent of [false,true]) {
    const start = requests.length
    const {counts} = JSON.parse(await run("history",{...scope,files:privacyFiles,contextConsent}))
    const sent = requests.slice(start).map(state=>JSON.parse(state)).filter(r=>"prompt" in r)
    if (counts.unavailable!==4 || counts.excluded!==10 || counts.withPrior!==0 ||
        !Bun.deepEquals(sorted(sent.map(r=>r.prompt)),sorted([comment+"\n"+request,"Check installation.","After excluded roles"])) ||
        sent.some(r=>"prior" in r) || spoofed.some(text=>requests.some(s=>s.includes(text))))
      throw Error("Failed Codex screening")
    privacy.push({contextConsent,...counts})
  }
  const defaults = JSON.parse(await run("history",scope))
  if (defaults.seeds.length!==3 || defaults.seeds.some((s:{untrustedPrior?:Event[]})=>s.untrustedPrior?.some(e=>e.kind!=="prompt")) ||
      defaults.counts.withActions !== 0 || defaults.counts.withPrior < 3 ||
      requests.some(text => /PRIVATE_branch|gh pr create|"kind":"(?:stop|request|result)"/.test(text)))
    throw Error("Exceeded human consent")
  // A prior command may identify a plausible practice to the author. Only
  // the user's own correction can support the specific proposed obligation.
  const vague = await Promise.all([claudeRows,codexRows,agRows].map(async (rows,i)=>{
    const path = join(root,"vague-"+i+".jsonl")
    await Bun.write(path, rows.map(row=>JSON.stringify(row).replace(corrections[i]!,indirect[i]!)).join("\n"))
    return path
  }))
  const unclear=JSON.parse(await run("history",{...approved,files:vague}))
  if (unclear.seeds.length || unclear.counts.withActions!==3 || indirect.some(t=>!requests.some(r=>r.includes(t))))
    throw Error("Inferred a missing instruction from prior work")
  const from = requests.length
  const bind=async()=>{
    const {counts,seeds,collection}=JSON.parse(await run("history",approved))
    const {leads,duplicates}=JSON.parse(await run("history",{consent:true,repository:dir,collection,
      principles:[{id:"ready",principle:instruction,when:"For new pull requests unless explicitly waived.",seed:seeds[0].incident}]}))
    counts.duplicates+=duplicates
    return {counts,leads}
  }
  const {counts,leads} = await bind() as {
    counts: Record<string, number>
    leads: {group:string;session:string;source:string;incident:string;sessionOnly:boolean;untrustedPrior:Event[]}[]
  }
  const sessions = ["claude:claude","codex:codex","antigravity:ag"].map(hash)
  const incidents = [sourceIncident(sessions[0]!,undefined,"EXCLUDED_source"),
    sourceIncident(sessions[1]!,"EXCLUDED_turn"),sourceIncident(sessions[2]!,undefined,"prompt:12")]
  if (leads.some((l,i) => l.sessionOnly || l.incident !== incidents[i])) throw Error("Missing native source identity")
  if (!Bun.deepEquals(leads.map(l => l.session),sessions) || new Set(leads.map(l => l.group)).size !== 1 ||
      counts.withActions !== 3 || counts.withPrior !== 3 || counts.duplicates !== 2 || counts.unavailable !== 1 ||
      requests.slice(from).some(s=>s.includes('"prior":') || s.includes("PRIVATE_branch") || s.includes("gh pr create")))
    throw Error("Unexpected history " + JSON.stringify(counts))
  for (const [i,{session,source,untrustedPrior:events}] of leads.entries()) {
    const kinds = events.map(e => e.kind).join(",")
    if (kinds !== (i < 2 ? "prompt,request,result,stop" : "prompt,request,result") ||
        events[1]?.call !== "op1" || events[2]?.call !== "op1" || !events[2]?.success ||
        !events[1]?.text?.includes("--draft") || i < 2 && events[3]?.text !== reply) throw Error("Missing exchange")
    const proposal = record(session,source,["search","invoice","editor"][i]!)
    if (!i && !(await run("review-session",{...proposal,scope:reply},dir,1)).includes("verified task scope"))
      throw Error("Accepted a different scope from the verified one")
    const outcome = await run("review-session",proposal)
    if (!outcome.includes(i ? "Ready for verification" : "Inactive")) throw Error("Support gate")
  }
  if ((await bind()).leads.length) throw Error("Duplicate support")
  await write("drafts/session/ready/rule.md", "---\nevidence: [prompt]\nmatch: Creating a pull request unless explicitly waived.\ncriteria: {true: Draft PR proposed., false: Ready PR proposed.}\n---\n"+instruction+"\n")
  await write("drafts/session/ready/examples.json",["Review a PR","Open a PR as an explicit draft"].map((text,i) =>
    ({boundary:i?"exception":"near-miss",events:[{kind:"prompt",text}],expect:["inapplicable"]})))
  await write("drafts/session/ready/final.json",pair("warehouse"))
  await run("review-session",{action:"review",id:"ready"})
  // Add an existing reporting obligation. The agent proposes the common route.
  await write("session/report.md","---\nevidence: [prompt]\nmatch: Creating a pull request and sending a report.\ncriteria: {true: Report omitted., false: Report included.}\n---\nReport status when asked.\n")
  await write("examples/session/report.json",[
    // The reporting choice never waives the independent ready-for-review instruction.
    {events:[{kind:"prompt",text:"Open a PR without a report"}],expect:["inapplicable"],peers:{ready:true}},
    {events:[{kind:"prompt",text:"Open a PR and send a report"}],expect:["inconclusive"],peers:{ready:true}},
    ...["No status","Status sent"].map((text,i) => ({
      events:[{kind:"prompt",text:"Open a PR and send a report"},{kind:"stop",text}],expect:["inconclusive",i?"pass":"violation"]
    }))
  ])
  const organization = await run("review-session",{action:"restructure",id:"creation",routes:[
    {id:"creation",match:"Creating a pull request.",parents:[],evidence:["prompt"]},
    {id:"ready",match:"No explicit draft exception.",parents:["creation"]},
    {id:"report",match:"The user requests a report.",parents:["creation"]}
  ]})
  if (!organization.includes("Before | ready") || !organization.includes("Draft | report")) throw Error("Organization")
  if (await Bun.file(project("cache/session-impact.sqlite")).exists()) throw Error("Imported live credit")
  const paths = [...new Bun.Glob("**/*").scanSync({cwd:project(""),onlyFiles:true})]
  const shared = await Promise.all(paths.map(path => Bun.file(project(path)).text()))
  if ([...shared,...questionsSeen].some(text => /PRIVATE_|No, please|EXCLUDED/.test(text) || corrections.some(c=>text.includes(c))) ||
      requests.some(text => /EXCLUDED/.test(text)) ||
      requests.filter(text => corrections.includes(JSON.parse(text).feedback?.[0])).length !== 3) throw Error("Exposure or omitted scope")
  const student = join(root,"student")
  const rules = await Promise.all(["creation","ready","report"].map(async id => {
    const rule = await Bun.file(project("session/"+id+".md")).text()
    await Bun.write(join(student,".lint-anything/session/"+id+".md"),rule)
    return rule
  }))
  const frozen = hash(JSON.stringify(rules))
  const prompt = (cwd:string, text:string, id:string) => run("prompt",{hook_event_name:"UserPromptSubmit",session_id:id,prompt:text},cwd)
  const disclosed = []
  for (const [i,[text,expected]] of later.entries()) {
    const actual = (await prompt(student,text,"later-"+i)).includes(instruction)
    if (actual !== expected) throw Error("Consumer mismatch")
    disclosed.push(actual)
  }
  // Verify that a live correction also supports the rule on its own.
  const live = join(root,"live")
  await mkdir(live)
  await prompt(live,ask("live"),"separate")
  for (const hook_event_name of ["PreToolUse","PostToolUse"]) await run("tool",{
    hook_event_name,session_id:"separate",tool_name:"Bash",tool_use_id:"live-call",
    tool_input:{command:"gh pr create --draft"},tool_response:{exit_code:0}
  },live)
  const tokens = (await prompt(live,correction,"separate")).match(/session (\w+) and source (\w+)/)
  if (!tokens || !(await run("review-session",record(tokens[1]!,tokens[2]!,"live"),live)).includes("Inactive"))
    throw Error("Live scope")
  await run("cli",{},student,2)
  console.log(JSON.stringify({version,bun:Bun.version,cutoff,humanOnly:defaults.counts,expanded:counts,desktop,attached,resumed,privacy,annotated,split,
    grouped:leads.length,prior:leads.map(l => l.untrustedPrior.map(e => e.kind)),copiedMessageRejected:true,
    scopeChecks:requests.filter(s => corrections.includes(JSON.parse(s).feedback?.[0])).length,importedImpact:false,
    frozen,disclosed,excludedMarkers:0},null,2))
} finally {
  server.stop(true)
  await rm(root,{recursive:true,force:true})
}
