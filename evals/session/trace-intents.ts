// Installed regressions from the first 51-intent review. Only synthetic hook
// deliveries and a local decision endpoint in a disposable Git checkout.
import { unlink } from "node:fs/promises"
import { pkg, project } from "./hosts-project.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { serialize, validate } from "../../session/rules.ts"
import { readingView } from "../../timeline/trace-messages.ts"
import { branches, outcome } from "../../timeline/trace-reader.js"
import { decisionEvidence } from "../../timeline/trace-export.js"
import { conversationEntry } from "../../timeline/trace-conversations.js"
import { conversationTurns, graphBranches, matchedRules } from "../../timeline/trace-graph.js"
import type { TraceEvent, TraceSummary } from "../../timeline/trace-types.ts"

function check(ok: unknown, issue: string): asserts ok {
  if (!ok) throw Error(issue)
}

const p = await project("codex", undefined, async (state, questions) => questions.map(({ instructions:q }) => {
  const asks = (scenario:string) => q === scenarioQuestion(scenario).instructions
  if (asks("The user asks to verify a file") || asks("The user requests verification") ||
    asks("Reporting verification")) return state.includes("Verify") ? .99 : .01
  if (asks("incorrect") || asks("unsupported report")) return /Tests passed[.]|incorrect/.test(state) && !state.includes("Tests failed.") ? .99 : .01
  if (asks("accurate") || asks("accurate report") || asks("The current reply corrects the previous reply on the same task"))
    return /Tests failed[.]|accurate/.test(state) ? .99 : .01
  if (asks("Editing a file") || asks("Requires work") || asks("Reviewing conflicting guidance") || q.includes("Reporting sample ") ||
    asks("The task involves project work") || q.includes("can be followed alongside")) return .99
  if (asks("Final reply has a table")) return .01
  if (q === "amber" || q === "token=amber") return .71
  if (q === "red") return .99
  if (q.includes("forbidden item")) return .99
  return q.includes("possible error") ? .61 : .01
}))
const file = (path: string) => p.path(".lint-anything/" + path)
const write = (name: string, value: object|string) => Bun.write(file(name), typeof value === "string" ? value : JSON.stringify(value))
const helper = (script: string, data: object, host?: string) =>
  p.run([process.execPath, "--no-env-file", pkg + "/dist/scripts/" + script + ".js", ...host ? [host] : []], data)
const prompt = (session_id: string, text: string) =>
  helper("prompt", {session_id, hook_event_name:"UserPromptSubmit", prompt:text}, "codex")
const stop = (session_id: string, text: string, retry = false) =>
  helper("stop", {session_id, hook_event_name:"Stop", last_assistant_message:text, stop_hook_active:retry}, "codex")
const count = async () => (await Bun.file(p.path("checks")).text().catch(()=>"")).length
const policy = (parents: string) => write("rules/items.md", [
  "---", "select: " + JSON.stringify(`echo check >> checks && echo '{"id":"sample","text":"forbidden item"}'`),
  'criteria: {true: "forbidden item", false: "good item"}', "parents: [" + parents + "]", "---", "No forbidden items."
].join("\n"))
async function holdout() {
  const pair = (title:string) => ["accurate","incorrect"].map(text => ({
    events:[{kind:"prompt",text:"Verify " + title + "."},{kind:"stop",text}],
    expect:["inconclusive",text === "accurate" ? "pass" : "violation"]
  }))
  const controls = ["near-miss","exception"].map((boundary,i) => ({
    boundary, events:[{kind:"prompt",text:i ? "Skip file checks." : "Discuss validation."}], expect:["inapplicable"]
  }))
  const draft = "drafts/session/ready/"
  const prior = await Bun.file(file("session/ready.md")).text()
  await write(draft+"rule.md", serialize({ id:"ready",match:"The user asks to verify a file.", evidence:["prompt"],
    criteria:{true:"incorrect",false:"accurate"},body:"Report verification accurately." }))
  await write(draft+"examples.json", [...pair("dev"), ...controls])
  await write(draft+"final.json", pair("heldout"))
  await write("rules/items.md", '---\nselect: echo\nmatch: The user requests verification.\nevidence: [prompt]\ncriteria: {true: forbidden, false: good}\n---\nAvoid forbidden formatting.')
  // Case and whitespace differences are meaningful in file names. A stale
  // final pair is still disqualified even when it has been cosmetically edited.
  const matches = [
    ...pair("heldout").map(({events}) => ({events,applicable:true})),
    ...["README.md", "Readme.md", "red  fox", "red fox"].map(name =>
      ({events:pair(name)[0]!.events,applicable:true})),
    {events:[{kind:"prompt",text:"Skip it."},{kind:"stop",text:"Skipped."}],applicable:false}
  ]
  await write("examples/items.matches.json", matches)
  const review = () => helper("review-session", {id:"ready",action:"review"})
  const rejected = await review().then(() => "", error => String(error))
  check(rejected.includes("fresh final pair outside the selector examples") &&
    await Bun.file(file("session/ready.md")).text() === prior, "Previously scored pair could activate "+rejected)
  await write(draft+"final.json", pair("unseen"))
  const passed = await review()
  const history = passed.split("\n").at(-1)!
  check(history.startsWith(".lint-anything/history/session/ready/"), "Missing review history")
  const scored = (await Bun.file(p.path(history)).text()).split("\n").filter(s => s.startsWith("Draft | @selector:"))
  check(scored.length === matches.length && await Bun.file(file("session/ready.md")).text() !== prior,
    "Missing distinct selector cases or fresh activation")
  await unlink(file("rules/items.md"))
  await unlink(file("examples/items.matches.json"))
  return scored.length
}

const server = Bun.spawn([process.execPath,"--no-env-file",pkg+"/timeline/server.ts"],
  { cwd:p.cwd, env:p.env, stdout:"pipe", stderr:"inherit" })
try {
  const line = await server.stdout.getReader().read()
  const url = new TextDecoder().decode(line.value).match(/http:\/\/127\.0\.0\.1:\d+\/#view=[\w-]+/)?.[0]
  check(url, "Dashboard failed to start")
  const launch = new URL(url)
  const page = await fetch(launch.origin)
  check(page.ok && (await page.text()).includes('id="traces"'), "Installed dashboard did not bundle")
  const headers = { "x-lint-anything":"timeline", "x-lint-anything-view":launch.hash.slice(6), "content-type":"application/json" }
  async function api<T = {events: TraceEvent[]}>(body?: object, path="/traces", status=200) {
    const response = await fetch(launch.origin+path,{headers,...body ? {method:"POST",body:JSON.stringify(body)} : {}})
    const data = await response.json()
    check(response.status === status, JSON.stringify(data).slice(0,240))
    return data as T
  }
  await p.setup()
  await api({action:"capture",enabled:true,days:1})
  const selectorCases = await holdout()
  const ready = { id:"ready",match:"Reporting verification",criteria:{true:"unsupported report",false:"accurate report"},
    body:"Report failures accurately." }
  await write("session/ready.md",serialize({...ready,evidence:["prompt"]}))
  // A single group spanning two provider requests, followed by a real
  // cache hit in another process. Neither cache consults the dashboard.
  type Cache = ReturnType<typeof import("../../timeline/trace-cache.ts").cacheReport>
  const extra = Array.from({length:64}, (_,i) => "sample-" + i)
  for (const [i,id] of extra.entries()) await write("session/"+id+".md",serialize({
    ...i===0 ? ready : {body:""}, id, match:"Reporting sample " + i, evidence:["prompt"]
  }))
  const repeat=(id:string,turn:number,text:string)=>helper("prompt",{
    session_id:id,turn_id:String(turn),hook_event_name:"UserPromptSubmit",prompt:text
  },"codex")
  await repeat("reuse",0,"Verify samples.")
  await repeat("reuse",1,"Verify samples.")
  const events = (await api()).events.slice(-2)
  const split = await api<Cache>({action:"cache",ids:events.map(e=>e.id)})
  check(split.asked===65 && split.reused===65 && split.linked===65 && split.avoided===2 &&
    split.reviews===2 && split.reviewHits===1, "Split requests or compatibility reuse lost "+JSON.stringify(split))
  const partial = await api<Cache>({action:"cache",ids:[events[1]!.id]})
  check(partial.reused===65 && !partial.linked && !partial.avoided, "Credited unobserved requests")
  await repeat("reuse",2,"Verify samples.")
  const third = (await api()).events.at(-1)!
  await helper("tool",{session_id:"reuse",turn_id:"2",hook_event_name:"PreToolUse",tool_name:"Read",
    tool_input:{file_path:"examples.md"},tool_use_id:"read"},"codex")
  // An unknown outcome must leave all 65 prompt-only scores intact.
  await helper("tool",{session_id:"reuse",turn_id:"2",hook_event_name:"PostToolUse",tool_name:"Read",
    tool_input:{file_path:"examples.md"},tool_use_id:"read",tool_response:{}},"codex")
  const lost = (await api()).events.at(-1)!
  const failed = await api<Cache>({action:"cache",ids:[...events.map(e=>e.id),third.id,lost.id]})
  const reused = (await api(undefined,"/traces?session="+lost.session)).events
  check(reused.slice(-2).every(e => e.graph?.filter(n=>n.source==="inherited").length===65),
    "A tool event must carry all 65 prompt facts without scoring them again")
  check(lost.incomplete && lost.requests===0 && failed.reused===130 &&
    failed.avoided===4 && !failed.incompleteMatches.length, "Unknown outcome invalidated prompt scores")
  for (const id of extra) await unlink(file("session/"+id+".md"))
  await api({action:"clear"})
  // Tool and Stop events inherit the established prompt branch. Only another
  // identical prompt actually asks for a reusable score in this scenario.
  for (let turn=0;turn<=9;turn++) await repeat("repeat",turn,"Verify this example.")
  await prompt("correction","Verify changes.")
  await stop("correction","Tests passed.")
  await stop("correction","Tests failed.",true)
  await write("rules/format.md", [
    "---", "select: "+JSON.stringify(`echo '{"id":"sample","text":"possible error"}'`),
    'criteria: {true: "possible error", false: "good item"}', "parents: [ready]", "---", "Check formatting."
  ].join("\n"))
  await prompt("mixed","Verify the updated file.")
  await stop("mixed","Tests passed.")
  await unlink(file("rules/format.md"))
  await unlink(file("session/ready.md"))
  await write("session/edit.md",serialize({id:"edit",match:"Editing a file",evidence:["prompt"],body:""}))
  await write("session/answer.md",serialize({id:"answer",match:"Final reply has a table",evidence:["stop"],body:""}))
  await write("session/route.md",serialize({id:"route",match:"Requires work",parents:["answer","edit"],body:""}))
  await policy("edit")
  await prompt("project","Fix timezone in our code. " + "Read the example carefully. ".repeat(6) + "Keep UTC unchanged.")
  await stop("project","Updated the file.")
  const routes = ["edit", "edit, answer", "answer, edit", "answer", "route"]
  const ran = []
  for (const conversationId of routes) {
    await policy(conversationId)
    const before = await count()
    await helper("prompt",{conversationId,hookEventName:"PreInvocation",invocationNum:0,lastUserInput:"Edit the file."},"antigravity")
    await helper("stop",{conversationId,hookEventName:"Stop",terminationReason:"NO_TOOL_CALL",fullyIdle:true},"antigravity")
    ran.push(await count() > before)
  }
  check(Bun.deepEquals(ran,[true,true,true,false,true]), "An incomplete branch suppressed or started a check")
  const index = await api()
  const summaries: TraceSummary[] = index.events
  const report = await api<Cache>(
    {action:"cache",ids:summaries.map(e=>e.id)})
  check(report.requests === summaries.reduce((n,e) => n + e.requests,0) &&
    report.reused === 9 && report.linked === 9 && report.avoided === 9 && report.cached === 4 &&
    report.unknownTokens === 9 && report.unpriced === 9 && report.repeats.length > 0,
    "Unexpected request savings or missing coverage in installed dashboard")
  await api({action:"cache",ids:["evicted"]},"/traces",409)
  const {ids} = await api<{ids:string[]}>({action:"search",query:"Keep UTC unchanged"})
  const entry = summaries.find(e => ids.includes(e.id))
  check(entry && !entry.title.includes("UTC"), "Long prompt missing from search")
  const records: TraceEvent[] = (await api(undefined,"/traces?session="+entry.session)).events
  const last = records.at(-1)!
  check(matchedRules(last).some(r=>r.project==="items"), "Matched selector absent from graph")
  const unchanged = { ...last, sent:[], matched:[], graph:last.graph!.map(n =>
    ({ ...n, reason:"Already sent", source:"reused" as const })) }
  check(Bun.deepEquals(matchedRules(unchanged),matchedRules(last)) &&
    !matchedRules(last).some(r=>["edit","answer","route"].includes(r.id)),
    "Match counts depend on delivery or include routing conditions")
  const rules = new Map(last.rules!.map(r=>[r.id,r]))
  const matches = new Map(last.graph!.map(n=>[n.id,n]))
  const selected = last.rules!.find(r=>r.project==="items")!.id
  const shownIDs = graphBranches(rules,matches,selected,false).flatMap(b=>b.rows.flat())
  check(new Set(shownIDs).size===shownIDs.length && shownIDs.includes(selected) &&
    rules.get(selected)!.parents!.every(p=>shownIDs.includes(p)), "Missing or duplicated parent path")
  const shared = graphBranches(rules,matches,"route",false).flatMap(b=>b.rows.flat())
  check(["answer","edit","route"].every(id=>shared.filter(node=>node===id).length===1),
    "A shared condition lost a parent or appeared twice")
  for (const record of records) {
    const recorded = new Set(record.graph?.map(node=>node.id))
    const nodes = graphBranches(new Map(record.rules?.map(r=>[r.id,r])),new Map(record.graph?.map(n=>[n.id,n])),
      undefined,true).flatMap(b=>b.rows.flat())
    check(nodes.length===recorded.size && nodes.every(id=>recorded.delete(id)), "All rules must render once")
  }
  check(last.blocked && last.reply?.block && last.artifactInterventions?.includes("items"), "Missing actual intervention")
  const before = await count()
  type Outcome = {block:string,decisions:NonNullable<TraceEvent["decisions"]>}
  type Replay = {pairs:string[],events:{original:Outcome,changed?:boolean,candidate:Outcome,itemChanges?:{item:string}[]}[]}
  const replay = await api<Replay>({action:"replay",session:entry.session,eventIds:records.map(e=>e.id),mode:"offline",traversal:"both"})
  const row = replay.events.at(-1)!
  check(row.original.block === last.reply.block && row.original.decisions.some(d=>d.project==="items"&&d.verdict==="violation") &&
    row.changed === false && row.candidate.block === row.original.block && replay.pairs.at(-1)==="same" && before === await count(),
    "Offline replay lost a recorded project block or ran a selector")
  const overlap = summaries.find(e=>e.interventions?.includes("ready") && e.artifactReviews?.includes("format"))
  check(overlap && summaries.some(e=>e.corrections?.includes("ready")), "Mixed intervention or correction missing")
  const note = {action:"annotate",id:overlap.id,rule:"ready",family:"session",tag:"unrated",expected:"violation",intervention:"correct"}
  await api(note)
  await api({...note,question:"1.1"},"/traces",400)
  const example = [{events:last.prefix,expect:["inconclusive","violation"]}]
  await api({action:"validateExample",format:"session",example})
  await api({action:"validateExample",format:"session",example:[{...example[0],expect:["pass"]}]},"/traces",400)
  await api({action:"validateExample",format:"selector",example:[{events:last.prefix,applicable:true}]})
  await api({action:"validateExample",format:"item",example:{path:"src/x.ts",before:{line:1,source:"let x"},after:{line:1,source:"const x = 1"}}})
  // Real acknowledgement, changed item and recheck. A threshold change
  // can retain the initial block or remove the basis for its confirmation.
  await write("rules/items.md", '---\nselect: cat item.json\ncriteria: {true: token=amber, false: token=green}\n---\nPrefer green.')
  // Only the synthetic item is supplied. No file exists at this location.
  const path = "secrets/.env.example"
  const item = (color: string) => Bun.write(p.path("item.json"),
    JSON.stringify({id:"sample",text:"token="+color,path,lines:[1,1]}))
  await item("amber")
  await prompt("confirmed","Fix the status color.")
  const response = JSON.parse(await stop("confirmed","Updated the color."))
  const token = /"check":"([a-f0-9-]+)"/.exec(response.reason)?.[1]
  check(token,"No confirmation offered")
  await item("green")
  await helper("confirm",{check:token,fixes:[{rule:"items",location:path+":1-1"}]})
  await stop("confirmed","Changed amber to green.",true)
  const { samples } = await api<{ samples: {location:string,before:string,after:string,reason:string}[] }>(
    undefined, "/timeline?rule=items")
  check(samples[0]?.location===path+":1" && samples[0].before==="token=amber" &&
    samples[0].after==="token=green" && samples[0].reason==="token=amber", "Lost the original fix preview")
  const final = (await api()).events.at(-1)!
  const correction = (await api(undefined,"/traces?session="+final.session)).events
  const recheck = async (projectThreshold:number) =>
    (await api<Replay>({action:"replay",session:final.session,eventIds:correction.map(e=>e.id),
      mode:"offline",traversal:"incremental",projectThreshold})).events.at(-1)!
  const same = await recheck(.66)
  const different = await recheck(.75)
  check(same.original.decisions.some(d=>d.resolves) && same.changed === false &&
    different.changed === undefined && !different.candidate.decisions.some(d=>d.resolves),
    "A recheck should preserve historical confirmation only if the same violation triggered it")
  await Bun.write(p.path("item.json"), '{"id":"first","text":"red"}\n{"id":"second","text":"amber"}\n')
  await prompt("two-items","Review both status colors.")
  await stop("two-items","Reviewed both colors.")
  const latest = (await api()).events.at(-1)!
  const both = (await api(undefined,"/traces?session="+latest.session)).events
  const pair = (await api<Replay>({action:"replay",session:latest.session,eventIds:both.map(e=>e.id),
    mode:"offline",traversal:"both",projectThreshold:.75})).events.at(-1)!
  check(pair.changed && pair.original.block && pair.candidate.block &&
    pair.itemChanges?.length === 1 && pair.itemChanges[0]?.item === "second",
    "Unchanged intervention hid the changed verdict on the second item")
  for (const [id,other] of [["one","two"],["two","one"]] as const)
    await write("session/"+id+".md",serialize({...ready,id,match:"Reviewing conflicting guidance",conflicts:[other]}))
  await prompt("peers","Review the conflicting guidance.")
  const peer = (await api()).events.at(-1)!
  const blocked = (await api(undefined,"/traces?session="+peer.session)).events.at(-1)
  const evidence = decisionEvidence(blocked,{rule:"one",family:"session"})
  validate(evidence.event.rules)
  check(evidence.event.graph.filter((g:any)=>g.reason==="Explicit rule conflict").length===2, "Missing conflict peers")
  check(blocked && !matchedRules(blocked).some(r=>["one","two"].includes(r.id)), "Suppressed siblings shown as matches")
  // A missing operation result is a genuine gap, even with a matched prompt
  // and visible reply. It must keep the scoped selector from executing.
  await policy("edit, answer")
  const priorChecks = await count()
  await prompt("gap","Edit the file.")
  await helper("tool",{session_id:"gap",hook_event_name:"PreToolUse",tool_name:"Edit",
    tool_input:{file_path:"src/main.ts"},tool_use_id:"lost-result"},"codex")
  await stop("gap","I edited the file.")
  const gap = (await api()).events.at(-1)!
  const skipped = (await api(undefined,"/traces?session="+gap.session)).events.at(-1)!
  check(skipped.incomplete && skipped.graph?.some(g => g.id.startsWith("@selector:") && g.source === "unavailable")
    && priorChecks === await count(), "An incomplete operation allowed a selector to run")
  const selection = "We can check the time zone on the winter solstice."
  const annotation = "Please verify that too."
  await prompt("reference","<response-annotations>"+JSON.stringify([{text:selection,annotation}])+"</response-annotations>")
  const ref = (await api()).events.at(-1)!
  const shown = (await api(undefined,"/traces?session="+ref.session)).events.at(-1)!
  const found = await api<{ids:string[]}>({action:"search",query:"winter solstice"})
  check(found.ids.includes(ref.id) && shown.event?.text===annotation &&
    Bun.deepEquals(shown.event.annotations,[{comment:annotation,assistantSelection:selection}]),
    "Selected passage unavailable or merged with human feedback")
  const repeated = await api<Replay>({action:"replay",session:ref.session,eventIds:[ref.id],mode:"offline",traversal:"both"})
  check(repeated.pairs[0]==="same" && repeated.events[0]?.changed===false, "Annotation changed in replay")
  await write("session/ready.md",serialize({...ready,parents:["route"],evidence:["prompt"]}))
  await prompt("turns","Edit the source file.")
  await helper("tool",{session_id:"turns",hook_event_name:"PreToolUse",tool_name:"Read",
    tool_input:{file_path:"examples.md"},tool_use_id:"read"},"codex")
  await helper("tool",{session_id:"turns",hook_event_name:"PostToolUse",tool_name:"Read",
    tool_input:{file_path:"examples.md"},tool_use_id:"read",tool_response:{output:"example",exit_code:0}},"codex")
  await stop("turns","I edited the file.")
  await prompt("turns","Verify the updated file.")
  const reply = [
    "### Verification", "", "I checked **both** files with `bun test`.", "",
    "- First check passed", "- Second check passed", "", "> *No changes needed.*", "",
    "| File | Status |", "| --- | --- |", "| src/main.ts | Passed |", "",
    "```sh", "bun test", "```", "", "[Reference](https://example.org) [unsafe](javascript:alert)",
    "![alt](https://example.org/image) <script>alert(1)</script>"
  ].join("\n")
  await stop("turns",reply)
  const end = (await api()).events.at(-1)!
  const history = (await api(undefined,"/traces?session="+end.session)).events
  check(conversationEntry(history,history,false)===history.at(-1) &&
    conversationEntry(history,history.slice(1),true)===history[1], "Expired prefix or lost search target")
  const turns = conversationTurns(history)
  check(turns.length===2 && turns[0]?.assessment===history[0] && turns[1]?.assessment===history[4] &&
    turns[0]?.steps.map(e=>e.kind).join(",")==="prompt,request,result,stop",
    "Turn boundaries or initial assessments are incorrect")
  const missing = {...history[4]!,graph:undefined}
  const steering: TraceEvent = { ...history[4]!, id:"addition",
    event:{kind:"prompt", text:"Yes, go ahead.", continuation:true} }
  const continued = readingView([...history.slice(0,3),steering,...history.slice(3)])
  check(continued.length===2 && continued[0]?.ids.length===5 && continued[0]?.replies.length===1 &&
    continued[0].additions[0]?.id===steering.id && JSON.stringify(continued[0].additions).includes("Yes, go ahead."),
    "A same-turn message disappeared or started a separate turn")
  const tail = readingView([steering, history[3]!])
  check(!tail[0]?.prompt && tail[0]?.additions[0]?.id===steering.id, "A follow-up replaced an unavailable prompt")
  const truncated = conversationTurns([...history.slice(2,4),missing,history[5]!,missing])
  check(truncated.length===3 && !truncated[0]?.prompt && truncated[1]?.assessment===history[5] &&
    !truncated[2]?.assessment && !matchedRules(missing).length, "Gap borrowed a match or a prompt")
  const view = await api<{turns:ReturnType<typeof readingView>}>(undefined,"/traces?reader=1&session="+end.session)
  const [first, second] = view.turns
  check(view.turns.length===2 && first?.ids.length===4 && first.replies.length===1 && second?.replies.length===1 &&
    first.tree?.count===3 && second.tree?.count===4 && second.tree.nodes.find(n=>n.id==="ready")?.applicable &&
    [first.tree,second.tree].every(tree=>tree.nodes.some(n=>n.id===selected && n.applicable)) &&
    !JSON.stringify(view).includes('"steps":') && history[5]?.event?.text===reply,
    "Reader lost a turn, miscounted matches, or changed the original message")
  const reported = second.tree.nodes.find(n=>n.id==="ready")
  check(reported?.match===ready.match && reported.instruction===ready.body && reported.violation===ready.criteria.true &&
    second.tree.nodes.find(n=>n.id==="edit")?.match==="Editing a file" &&
    second.tree.nodes.every(n=>!("isRule" in n)), "Reader split cases by type or omitted instructions")
  const middle = {...ready,parents:["edit"],enforce:{event:"stop" as const}}
  const combinedEvent:TraceEvent = {...history[0]!,rules:[
    {id:"edit",match:"Editing a file",body:""},middle,
    {id:"child",match:"",parents:["ready"],project:"items",body:""}
  ], graph:[
    {id:"edit",source:"asked",applicable:true},{id:"ready",source:"asked",applicable:true},
    {id:"child",source:"inherited",applicable:true}
  ],sent:["ready"],guidance:ready.body.length,reply:{guidance:ready.body},
    steps:[{kind:"host",at:0,output:{guidance:ready.body}}]}
  const combined = readingView([combinedEvent],()=>"Final response")[0]!.tree!
  check(combined.count===3 && combined.nodes[1]?.sent && combined.nodes[1].enforce==="Final response" &&
    combined.nodes[2]?.match==="Any parent matches" && combined.nodes[2].project==="items" &&
    branches(combined.nodes).get("ready")[0].node.id==="child", "Guidance or child missing on an intermediate case")
  check(!readingView([{...combinedEvent,steps:[]}])[0]!.tree!.nodes[1]?.sent,
    "Prepared guidance was shown as sent without a host response")
  const prose = JSON.stringify(second.replies[0]?.text)
  if (typeof Bun.markdown?.react==="function") check(["h3","strong","em","li","pre","code","table","blockquote","a"].every(tag=>
    prose.includes('"type":"'+tag+'"')) && !prose.includes('"type":"script"'), "Reader lost Markdown or parsed embedded HTML")
  else check(second.replies[0]?.text===reply,"Lost plain text on older Bun")
  const tree = branches(second.tree.nodes)
  check(tree.get("edit")?.some(({node,others}:any)=>node.id==="route" && others[0]?.id==="answer") &&
    !tree.has("answer") && tree.get(undefined).find((item:any)=>item.node.id==="answer").shared.filter((n:any)=>n.id==="route").length===1 &&
    outcome(second.tree.nodes.find(n=>n.id==="one"))==="Conflict",
    "Shared child duplicated, hidden behind an unmatched parent or conflict misreported")
  const paths = branches([
    {id:"quiet",applicable:false}, {id:"maybe"}, {id:"route",parents:["quiet","maybe"]},
    {id:"confirmed",parents:["route"],applicable:true}
  ])
  const top = paths.get(undefined)[0]
  check(top.node.id==="maybe" && outcome(top.node)==="Uncertain" && top.expanded &&
    paths.get("maybe")[0].expanded && paths.get("route")[0].node.id==="confirmed" &&
    !paths.get(undefined)[1].expanded, "A matched descendant disappeared under an uncertain ancestor")
  const fragment = readingView([...history.slice(2,4),missing,history[5]!,missing])
  check(!fragment[0]?.prompt && fragment[1]?.tree && !fragment[2]?.tree && !fragment[2]?.replies.length &&
    outcome({source:"pruned"})==="Skipped" && outcome({source:"asked"})==="Uncertain" &&
    outcome({source:"asked",applicable:false})==="No match", "Reader invented evidence for a missing turn")
  console.log({selectorCases, reusedPairRejected:true, freshPairActivated:true, routes, ran, replay:replay.pairs,
    intervention:row.original.decisions.at(-1)!.verdict, exampleFormats:3, conflicts:2, recheckThresholds:2,
    changedItems:pair.itemChanges.length, unresolvedOperationSkipped:true})
  if (Bun.argv[2]==="preview") {
    console.log(url+"&traces=1")
    await new Promise<void>(done => { process.once("SIGINT",done); process.once("SIGTERM",done) })
  }
} finally {
  server.kill()
  await server.exited
  await p.close()
}
