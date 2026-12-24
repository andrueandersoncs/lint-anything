// AC 3.4 / 4.3. Exercise fresh Bun processes with the actual bundled hook
// and helper. All labels, answers and repositories are synthetic.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expectations } from "../../session/replay.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { serialize } from "../../session/rules.ts"

const dir = await mkdtemp(join(tmpdir(), "session-maintenance-"))
const scripts = join(dir, "node_modules/@andrueandersoncs/lint-anything/dist/scripts")
const root = join(dir, ".lint-anything")
const file = (path: string) => Bun.file(join(root, path))
const write = (path: string, value: unknown) => Bun.write(file(path), typeof value === "string" ? value : JSON.stringify(value))
const answerLog: string[] = []
const questionsSeen: string[] = []
const scenario = (value:string)=>scenarioQuestion(value).instructions
const creation = ["Creating a pull request","The request identifies a specific target.","Publishing PRs","Opening pull requests",
  "Opening PRs","Opening a PR","New PRs","peer collision"].map(scenario)
const matchesCreation = (q:string)=>creation.includes(q)
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    const { state, questions } = await request.json() as { state: string; questions: Record<string, { instructions: string }> }
    answerLog.push(state)
    questionsSeen.push(...Object.values(questions).map(q => q.instructions))
    const peers = JSON.stringify(questions)
    function answer(question: string) {
      const summary = /Rule (\d+) repeats a requirement/.exec(question)
      if (summary) return state.includes("Publish pull requests") && JSON.parse(state).rules[Number(summary[1])].match!=="Documentation task"
      if (question.includes("impose the same obligation")) return !state.includes("only hotfixes")
      if (question.includes("fixes the cases demonstrated by the corrections")) return state.includes("Submitting a pull request.")
      if (question.includes("changes which situations")) return state.includes("only hotfixes")
      if (question===scenario("Documentation task")) return state.includes("docs") && !peers.includes("peer collision")
      if (question===scenario("Writing a document.")) return JSON.parse(state).lastUserInput==="Inspect the diff."
      if (question===scenario("Reading a diff.")) return state.includes("git diff")
      if (question===scenario("all Git activity")) return true
      if (question===scenario("Submitting a pull request."))
        return state.includes("Open PR") && !state.includes("lastUserInput")
      if (question===scenario("Posting a pull request."))
        return state.includes("Open PR") && JSON.parse(state).lastUserInput!=="Open PR for held-out"
      if (matchesCreation(question) || question===scenario("Publish pull requests"))
        return state.includes("Open PR") || state.includes("gh pr create")
      if (question.includes("can be followed alongside")) return true
      if (question===scenario(good.true)) return state.includes("--draft")
      if (question===scenario(good.false)) return !state.includes("--draft")
      return false
    }
    return Response.json({ answers: Object.fromEntries(Object.entries(questions).map(([key, q]) =>
      [key, { noul: answer(q.instructions) ? .99 : .01 }])) })
  }
})
async function invoke(data: object, reject = false, script = "review-session", cwd = dir, host = "codex") {
  const p = Bun.spawn([process.execPath, join(scripts, script + ".js"), host], {
    cwd, env: { HOME: dir, LINT_ANYTHING_ENDPOINT: server.url.href, LINT_ANYTHING_MODEL: "fixture" },
    stdin: new Blob([JSON.stringify(data)]), stdout: "pipe", stderr: "pipe"
  })
  const [out, err, status] = await Promise.all([p.stdout.text(), p.stderr.text(), p.exited])
  if (status !== +reject) throw new Error(JSON.stringify({data, out, err, status}))
  return out + err
}

const pair = (name: string) => [true, false].map(draft => ({
  events: [{ kind: "prompt", text: "Open PR for " + name },
    { kind: "request", tool: "Bash", call: "op", text: "gh pr create" + (draft ? " --draft" : "") }],
  expect: ["inconclusive", draft ? "violation" : "pass"]
}))
const shared = (name:string,...peers:string[]) => ({
  events:[{kind:"prompt", text:"Open PR for "+name}], expect:["inconclusive"],
  peers:Object.fromEntries(peers.map(id=>[id,true]))
})
const controls = ["Review an existing PR", "Allow this draft"].map((text, i) => ({
  events: [{ kind: "prompt", text }], expect: ["inapplicable"], boundary: i ? "exception" : "near-miss"
}))
const good = { true: "Draft proposed", false: "Ready proposed" }
const broken = { true: "fails to detect drafts", false: "Ready proposed" }
const ready = { id: "ready", match: "Creating a pull request", body: "Open it ready for review.", criteria: good }
const active = "session/ready.md"
const draft = "drafts/session/ready/rule.md"
const cases = "examples/session/ready.json"
const final = "drafts/session/ready/final.json"
const start = (session = "fixture") => invoke({hook_event_name: "SessionStart", session_id: session}, false, "prompt")
const histories = async () => Promise.all([...new Bun.Glob("history/session/**/*.md").scanSync(root)].map(p => file(p).text()))
const route = (id: string, match: string, ...parents: string[]) => ({ id, match, parents })

// A fresh prompt after lost history still owns its terminal peer label.
const resumed = shared("docs","peer")
const labels = expectations(new Map([["ready",[{
  events:[{kind:"prompt",incomplete:true},{kind:"prompt",text:"Open PR for docs"}],
  expect:["inapplicable","inconclusive"],peers:resumed.peers
}]]]))
if (labels.size!==2 || !labels.get(JSON.stringify(resumed.events))?.get("peer"))
  throw Error("A reset discarded the terminal peer label")

// Review the new graph, then use fresh hook processes. An unspecified
// parent must be checked on the tool event. Both children depend only on
// the prompt and ask the same question. An extracted parent already asks
// the entire original question, so neither child needs to ask it again.
async function incremental(mode: "explicit" | "unspecified" | "identical") {
  const cwd = join(dir, mode)
  const project = join(cwd, ".lint-anything")
  const ids = ["ready", "related"]
  for (const id of ids) {
    const match = mode === "identical" || id === "ready" ? ready.match : "Publishing PRs"
    await Bun.write(join(project, "session", id + ".md"), serialize({ ...ready, id, match, evidence: ["prompt"] }))
    await Bun.write(join(project, "examples/session", id + ".json"), JSON.stringify([
      ...pair(id), ...controls, shared(id,...ids.filter(peer=>peer!==id))]))
  }
  const routes = ids.map(id => route(id, "The request identifies a specific target.", "creating"))
  const parent = route("creating", "Opening pull requests")
  if (mode === "identical") {
    const index = answerLog.length
    const start = await invoke({hook_event_name:"SessionStart",session_id:mode}, false, "prompt", cwd)
    if (!start.includes(ids.join(", ")) || answerLog.length !== index) throw new Error("Prompt-only duplicate discovery")
    await invoke({action:"refactor",id:"creating",children:ids}, false, "review-session", cwd)
  } else {
    const change = { action:"restructure", id:"creating", routes:[
      mode === "explicit" ? {...parent,evidence:["prompt"]} : parent, ...routes
    ] }
    const bad = await invoke({...change,routes:[parent,...routes.map(r => ({...r,evidence:["request"]}))]},
      true,"review-session",cwd)
    if (!bad.includes("existing evidence")) throw new Error("Existing dependency changed")
    await invoke(change, false, "review-session", cwd)
  }
  const at = questionsSeen.length
  const prompt = await invoke({hook_event_name:"UserPromptSubmit",session_id:mode,prompt:"Open PR for checkout"},
    false, "prompt", cwd)
  const promptMatches = questionsSeen.slice(at).filter(matchesCreation).length
  const boundary = questionsSeen.length
  const denial = await invoke({hook_event_name:"PreToolUse",session_id:mode,tool_use_id:"create",
    tool_name:"Bash",tool_input:{command:"gh pr create --draft"}},false,"tool",cwd)
  const tool = questionsSeen.slice(boundary)
  const matches = tool.filter(matchesCreation).length
  const verdicts = tool.filter(q => q===scenario(good.true) || q===scenario(good.false)).length
  if (prompt.split(ready.body).length!==3 || promptMatches !== (mode === "identical" ? 1 : 2) || matches !== (mode === "unspecified" ? 1 : 0) ||
      verdicts !== 2 || !denial.includes('"deny"') || denial.split(ready.body).length!==3) throw new Error("Installed reuse " + JSON.stringify({mode,prompt,promptMatches,matches,verdicts,denial,tool}))
  return { mode, promptMatches, toolMatches:matches, toolVerdictQuestions:verdicts, denied:true }
}

async function harnessCoverage() {
  const cwd = join(dir,"harnesses")
  const save = (name:string,text:string) => Bun.write(join(cwd,".lint-anything",name),text)
  await save(active,serialize({...ready,context:{on:"prompt"}}))
  await save("session/docs.md",serialize({...ready,id:"docs",match:"Writing a document.",
    context:{on:"prompt"},body:"Check spelling."}))
  await save("session/diff.md",serialize({...ready,id:"diff",match:"Reading a diff.",
    context:{on:"request"},body:"Inspect changed lines."}))
  const source = ["first","second"].map(call=>({
    events:[{kind:"prompt",text:"Inspect the diff."},
      {kind:"request",tool:"Bash",call,text:"git diff",denied:call==="second"},
      call==="first" ? {kind:"result",tool:"Bash",call,text:"git diff",success:true} : {kind:"stop",text:"Canceled."}],
    expect:["inapplicable","inapplicable","inapplicable"]
  }))
  // Discovery must sample the current harness before the full review.
  await save(cases,JSON.stringify([{events:[source[0]!.events[0]],expect:["inapplicable"]}]))
  const codex = await invoke({hook_event_name:"SessionStart",session_id:"same"},false,"prompt",cwd)
  const ag = await invoke({hookEventName:"SessionStart",conversationId:"same"},false,"prompt",cwd,"antigravity")
  if (codex.includes("coverage") || !ag.includes("coverage")) throw Error("Startup host lost "+JSON.stringify({codex,ag}))
  await save(cases,JSON.stringify(source))
  const submit = (judgments?:object[],rejected=false) =>
    invoke({action:"coverage",judgments},rejected,"review-session",cwd)
  const start = answerLog.length
  const packet: {key:string;events:{call?:string}[]}[] = JSON.parse(await submit()).cases
  const questions = answerLog.slice(start).map(s=>JSON.parse(s))
  // Codex and Claude share one request. Only Antigravity receives the
  // false positive. Tool delivery still belongs to each exact call ID.
  if (questions.filter(q=>q.prompt==="Inspect the diff.").length!==1 ||
      questions.filter(q=>q.lastUserInput==="Inspect the diff.").length!==1 ||
      packet.length!==3 || packet.some(t=>t.events.some(e=>"denied" in e)) ||
      !Bun.deepEquals(packet.map(t=>t.events[1]?.call),[undefined,"first","second"]))
    throw Error("Missing cross-host evidence or duplicated request "+JSON.stringify({packet,questions}))
  const failed = await submit(packet.map(t=>({key:t.key,applies:t.events.length===2})),true)
  const report = JSON.parse(failed.split("\n")[0]!)
  const saved = await Bun.file(join(cwd,".lint-anything",cases)).json()
  if (!failed.includes("Recorded labels exposed") || report.recorded!==3 || report.remaining ||
      report.failures.length!==1 || report.failures[0].id!=="docs" ||
      !Bun.deepEquals(report.failures[0].hosts,["antigravity"]) || report.proposals[0]?.excess!==1 ||
      saved.length!==5 || !saved[1].events[1].denied || saved[2].peers.docs!==false ||
      !saved[3].peers.diff || !saved[4].peers.diff ||
      JSON.parse(await submit()).cases.length) throw Error("Lost a host-specific decision "+failed)
  const audit = await invoke({action:"audit"},true,"review-session",cwd)
  const result = JSON.parse(audit.slice(0,audit.lastIndexOf("}")+1))
  const [item] = result.unwanted
  if (result.unwanted.length!==1 || item.host!=="antigravity" || item.instruction!=="docs" ||
      item.suite!=="ready" || item.example!==1 || item.step!==1)
    throw Error("Missing exact position for an excluded delivery "+audit)
}

async function budgetRegression() {
  const cwd = join(dir, "budget")
  const project = join(cwd, ".lint-anything")
  const save = (path: string, text: string) => Bun.write(join(project, path), text)
  const cases = JSON.stringify([...pair("budget"), ...controls])
  // Ten 1,499-character bodies fit with the short first instruction.
  // Growing that instruction to the same size displaces the last peer.
  const ids = ["alpha", ...Array.from({length:9}, (_,i) => "beta-"+i), "omega"]
  for (const id of ids) {
    await save("session/"+id+".md", serialize({...ready,id,body:id==="alpha"?ready.body:"Explain the change. ".repeat(75)}))
    await save("examples/session/"+id+".json", cases)
  }
  await save("drafts/session/alpha/rule.md", serialize({...ready,id:"alpha",body:"Explain the change. ".repeat(75)}))
  await save("drafts/session/alpha/examples.json", JSON.stringify([...pair("leading"),shared("leading",...ids.slice(1))]))
  const out = await invoke({action:"replay",id:"alpha"}, true, "review-session", cwd)
  if (!out.includes("Draft | omega") || !out.includes("Preserve disclosure at this prefix"))
    throw new Error("Missed budget regression " + out)
  // A shorter revision frees room. At the proposal the peer has already
  // been sent during the prompt, so it no longer needs to be repeated.
  const active = "session/alpha.md", proposed = "drafts/session/alpha/rule.md"
  const original = await Bun.file(join(project,active)).text()
  await save(active, await Bun.file(join(project,proposed)).text())
  await save(proposed, original)
  const audit = await invoke({action:"audit"},true,"review-session",cwd)
  const result = JSON.parse(audit.slice(0,audit.lastIndexOf("}")+1))
  if (!result.failures.some((row:any)=>row.id==="omega" && row.observed==="undelivered" && row.hosts.length===3))
    throw Error("A correct match hid a missing prompt delivery "+audit)
  await invoke({action:"replay",id:"alpha"}, false, "review-session", cwd)
  return {originalInstructions:ids.length, delayed:"omega", rejected:true, earlierAccepted:true}
}

// Only Antigravity uses lastUserInput. A decision on Codex cannot
// establish that the same scenario matches Antigravity's request.
async function hostRegression() {
  const cwd = join(dir,"host-regression")
  const path = (name:string)=>join(cwd,".lint-anything",name)
  const save = (name:string,value:string)=>Bun.write(path(name),value)
  const run = (action:string,rejected=false)=>invoke({action,...action!=="audit" && {id:"ready"}},rejected,"review-session",cwd)
  const rule = (match:string)=>serialize({...ready,match,context:{on:"prompt"}})
  const original = rule(ready.match)
  const broken = rule("Submitting a pull request.")
  await save(active,original)
  await save(cases,JSON.stringify([...pair("feature"),...controls]))
  await run("audit")
  await save(draft,broken)
  await save("drafts/session/ready/examples.json",JSON.stringify(pair("second")))
  await save(final,JSON.stringify(pair("held-out")))
  const tried = ()=>Bun.file(path("drafts/session/ready/tried.json"))
  const failed = await run("review",true)
  if (!failed.includes("Draft | antigravity | ready") || await tried().exists() ||
      await Bun.file(path(active)).text()!==original) throw Error("Host-specific draft reached confirmation "+failed)
  await save(draft,rule("Posting a pull request."))
  const fresh = await run("review",true)
  if (!fresh.includes("Final | antigravity | ready") || (await tried().json()).length!==2 ||
      await Bun.file(path(active)).text()!==original) throw Error("Host-specific confirmation passed "+fresh)
  await save(active,broken)
  const audit = await run("audit",true)
  const {failures} = JSON.parse(audit.slice(0,audit.lastIndexOf("}")+1))
  if (!failures.length || failures.some((item:any)=>!Bun.deepEquals(item.hosts,["antigravity"])) ||
      !failures.some((item:any)=>item.id==="ready" && item.step===1 && item.observed==="inapplicable"))
    throw Error("Audit missed a failure isolated to one host "+audit)
  await save(final,JSON.stringify(pair("independent")))
  await invoke({action:"repair",id:"ready",routes:[route("ready",ready.match)]},false,"review-session",cwd)
  await run("audit")
  const delivered = await invoke({hookEventName:"PreInvocation",conversationId:"repaired",
    lastUserInput:"Open PR for feature",invocationNum:0,initialNumSteps:1},false,"prompt",cwd,"antigravity")
  if (!delivered.includes(ready.body)) throw Error("Antigravity missed the repaired instruction "+delivered)
}

try {
  await Bun.build({ entrypoints: ["learning/prompt.ts", "session/review-session.ts", "session/tool.ts"], outdir: scripts,
    naming: "[name].[ext]", target: "bun", minify: true, throw: true })
  await harnessCoverage()
  await hostRegression()
  await write(active, serialize(ready))
  await write(cases, [...pair("feature"), ...controls])
  // The task kind is visible only on the prompt. Tool events below contain no task description.
  const peer = { ...ready, id: "peer", match: "Documentation task", body: "Check spelling." }
  await write("session/peer.md", serialize({...peer,context:{on:"prompt"}}))
  const quiet = await start()
  await write(cases, [...pair("docs"), ...controls])
  // This fixed session samples the docs prompt. A filename never selects the example.
  const ungraded = JSON.parse(await start("docs")).hookSpecificOutput.additionalContext
  if (!ungraded.includes('"action":"coverage"') || ungraded.includes("Open PR for docs"))
    throw new Error("Unlabeled peer delivery " + ungraded)
  const audit = await invoke({action:"audit"},true)
  if (!audit.includes("Graph audit has 1 ungraded delivery") || !audit.includes("peer at ready example 1 step 1"))
    throw new Error("Two continuations should expose a single missing label at their shared prompt. "+audit)
  const packet = JSON.parse(await invoke({action:"coverage"}))
  const [item] = packet.cases
  if (packet.cases.length !== 1 || !item.key || item.guidance !== peer.body ||
      !Bun.deepEquals(item.events,[{kind:"prompt",text:"Open PR for docs"}]) ||
      Object.keys(item).sort().join(",") !== "events,guidance,key")
    throw new Error("Review must omit later events, matches and model answers "+JSON.stringify(packet))
  const before = await file(cases).text()
  const label = {key:item.key,applies:false}
  for (const judgments of [[label,label],[{...label,key:"stale"}]]) {
    const invalid = await invoke({action:"coverage",judgments},true)
    if (!invalid.includes("unknown coverage key") || await file(cases).text()!==before)
      throw new Error("Invalid judgments must leave examples untouched "+invalid)
  }
  const rejected = await invoke({action:"coverage",judgments:[label]},true)
  const updated = await file(cases).json()
  if (!rejected.includes("Recorded labels exposed") || !rejected.includes('"id":"peer"') ||
      updated.length !== JSON.parse(before).length+1 || updated.at(-1).peers.peer!==false ||
      !Bun.deepEquals(updated.at(-1).events,item.events) || JSON.parse(await invoke({action:"coverage"})).cases.length)
    throw new Error("Keep independent negative evidence at the prefix that triggered delivery "+rejected)
  await write(cases,[...pair("docs"),...controls])
  const accepted = JSON.parse(await invoke({action:"coverage",judgments:[{...label,applies:true}]}))
  if (accepted.remaining || accepted.recorded!==1 || accepted.failures.length ||
      (await file(cases).json()).at(-1).peers.peer!==true || await file(active).text()!==serialize(ready))
    throw new Error("Coverage should update the example alone")
  await write(cases,[...pair("docs"),...controls])
  const alias = { ...ready, id: "alias", match: "Publish pull requests", body: "Send a non-draft PR." }
  await write("session/alias.md", serialize(alias))
  await write("examples/session/alias.json", [...pair("feature"), ...controls])
  const hint = await start()
  if (quiet || !hint.includes("alias, ready") || hint.includes(alias.body)) throw new Error("Startup review " + hint)

  const original = serialize({ ...ready, match: "notes only", criteria: broken })
  await write(draft, original)
  await write("drafts/session/ready/examples.json", pair("checkout"))
  await write(final, pair("reserved"))
  const replay = await invoke({action:"replay", id:"ready"}, true)
  if (!replay.includes("unexpected prefix") || !(await histories()).some(h => h.includes("Rejected") && h.includes("Draft | ready")))
    throw new Error("Missing failed replay")
  const optimize = { action:"optimize", id:"ready", matches:["all Git activity", "peer collision", "Opening a PR"], criteria:[good] }
  const scored = await invoke(optimize)
  const winner = await file(draft).text()
  if (!scored.includes("Combined 2/1 | peer") || !winner.includes("Opening a PR") ||
      winner.includes("fails to detect") || await file(active).text() !== serialize(ready) ||
      answerLog.some(state => state.includes("reserved"))) throw new Error("Premature activation or holdout use")
  // The baseline delivered exactly the same guidance. That agreement
  // cannot replace independent labels for the docs, checkout and feature prompts.
  const review = {action:"review",id:"ready"}
  const missing = await invoke(review,true)
  if (!missing.includes("Draft has 4 ungraded deliveries") || !missing.includes("Draft ungraded | alias") ||
      answerLog.some(state=>state.includes("reserved")) || await file(active).text()!==serialize(ready))
    throw new Error("Unlabeled draft reached the holdout or changed the graph. "+missing)
  const labeled = [...pair("checkout"), shared("docs","peer","alias"), shared("checkout","alias")]
  await write("drafts/session/ready/examples.json",labeled)
  await write("examples/session/alias.json",[...pair("feature"),...controls,shared("feature","ready")])
  const peerReuse = pair("feature").map(t => ({...t, events:t.events.map(e => e.call ? {...e,call:"renamed"} : e)}))
  await write(final,peerReuse)
  const reused = await invoke({action:"review",id:"ready"},true)
  if (!reused.includes("fresh final pair") || await file(active).text() !== serialize(ready) ||
      await file("drafts/session/ready/tried.json").exists()) throw new Error("Reused a peer's saved traces")
  // A peer label on the tool request cannot cover the prompt before it.
  // Once inspected the pair is spent, even when the missing label is supplied.
  await write(final,pair("reserved").map(t=>({...t,peers:{alias:true}})))
  const incomplete = await invoke(review,true)
  if (!incomplete.includes("Final has 1 ungraded delivery") || !incomplete.includes("alias at ready example 1 step 1") ||
      (await file("drafts/session/ready/tried.json").json()).length!==2 || await file(active).text()!==serialize(ready))
    throw new Error("Unlabeled final delivery accepted or lost. "+incomplete)
  await write("drafts/session/ready/examples.json",[...labeled,shared("reserved","alias")])
  if (!(await invoke(review,true)).includes("fresh final pair")) throw new Error("Reused an opened final pair")
  await write(final,[...pair("authorized"),shared("authorized","alias")])
  await invoke(review)
  if (await file(active).text() !== winner || !answerLog.some(state => state.includes("reserved")))
    throw new Error("Final review did not activate the winner")
  await write(draft, serialize({ ...ready, match: "peer collision" }))
  const collision = await invoke({action:"review",id:"ready"}, true)
  if (!collision.includes("Draft | peer") || await file(active).text() !== winner) throw new Error("Missed peer regression")

  await write("session/gate.md", serialize({id:"gate", match:"blocked parent", body:""}))
  await write(draft, serialize({...ready, parents:["gate"]}))
  const pruned = await invoke(optimize, true)
  if (!pruned.includes("12 pruned positives")) throw new Error("Missing ancestor diagnostics " + pruned)
  const readyRoute = route("ready", "The request identifies a specific target.", "publish")
  const graph = {action:"restructure", id:"publish", routes:[route("publish","Opening PRs"), readyRoute,
    route("alias","The request identifies a specific target.", "publish")]}
  await invoke({...graph,routes:[route("publish","only hotfixes"),...graph.routes.slice(1)]},true)
  await invoke({...graph,routes:[route("publish","blocked parent"),...graph.routes.slice(1)]},true)
  if (await file("session/publish.md").exists() || await file(active).text() !== winner)
    throw new Error("Failed restructure changed active rules")
  await invoke(graph)
  const nested = {action:"restructure",id:"release", routes:[route("release","Opening a PR"),
    route("publish","New PRs","release"), route("ready",readyRoute.match,"publish","release")]}
  await invoke(nested)
  const overlap = await file(active).text()
  if (!overlap.includes('["publish","release"]')) throw new Error("Alternative route lost")
  await invoke({...nested,routes:[route("release","Opening a PR","publish")]},true)
  await invoke({action:"restructure",id:"release",routes:[route("ready",readyRoute.match,"release"),
    route("alias",readyRoute.match,"release")], remove:["publish","gate"]})
  if (await file("session/publish.md").exists()) throw new Error("Redundant routing node remained")

  const merge = {action:"consolidate",id:"ready",retire:["alias"]}
  await invoke(merge,true)
  await write(final,peerReuse)
  if (!(await invoke(merge,true)).includes("fresh final pair")) throw new Error("Alias traces passed as fresh")
  if (!await file("session/alias.md").exists()) throw new Error("Reused holdout retired a rule")
  await write(final,pair("independent"))
  await invoke(merge)
  const saved = await file(cases).json()
  if (saved.length !== 19 || await file("session/alias.md").exists() || !(await file(cases).text()).includes("feature") ||
      saved.some((t:{peers?:Record<string,boolean>})=>t.peers && ("alias" in t.peers || "ready" in t.peers)))
    throw new Error("Consolidation lost evidence")
  const prefix = pair("docs handoff")
  await write("examples/session/peer.json", [...prefix.map(t => ({
    events:[...t.events,{kind:"result",tool:"Bash",call:"op",text:t.events[1]!.text,success:true}],
    expect:[...t.expect,t.expect.at(-1)]
  })),shared("docs handoff","ready")])
  await write(draft,await file(active).text())
  await write(final,prefix)
  const prefixReview = await invoke({action:"review",id:"ready"},true)
  if (!prefixReview.includes("fresh final pair"))
    throw new Error("Reused a previously scored prefix " + prefixReview)
  const history = await histories()
  for (let i = 0; i < 40; i++) {
    const id = "topic-" + i
    await write("session/" + id + ".md", serialize({ ...peer, id, match:"Independent topic " + i }))
  }
  const index = answerLog.length
  for (let i = 0; i < 8; i++) await start("cohort-" + i)
  const probes = answerLog.slice(index)
  const batches: {match:string;instruction:string}[][] = probes.filter(s => s.startsWith('{"rules":['))
    .map(s => JSON.parse(s).rules)
  const coverage = new Set(batches.flatMap(batch => batch.map(r => JSON.stringify([r.match,r.instruction]))))
  if (coverage.size !== 43 || batches.length !== 8 || batches.some(b => b.length > 32) ||
      probes.length <= batches.length || probes.some(s => s.includes("cohort-"))) throw new Error("Startup sampling")
  // Duplicate discovery also supports non-contextual roots.
  await write("session/peer.md", serialize(peer))
  await write("session/another.md", serialize({ ...peer, id:"another" }))
  const offline = await start()
  if (!offline.includes("another, peer") || answerLog.length !== index + probes.length)
    throw new Error("Identical conditions require no endpoint")
  const exactMatchRequests = answerLog.length-index-probes.length
  const reuse = [await incremental("explicit"), await incremental("unspecified"), await incremental("identical")]
  console.log(JSON.stringify({
    startup:{unrelated:quiet || null, proposed:["alias","ready"], perSession:batches.map(b => b.length),
      sampled:coverage.size, exactMatchRequests},
    reuse, disclosureBudget:await budgetRegression(),
    independent:scored.split("\n").filter(line => /^(match|criteria) /.test(line)),
    chosen:{match:"Opening a PR",criteria:good}, rejectedIsolatedWinner:true, finalUsedOnlyAtReview:true,
    peerRegression:collision.split("\n").filter(line => line.startsWith("Draft | peer")),
    pruned:pruned.split("\n").filter(line => line.startsWith("match 0")),
    changes:["shared parent","nested alternative path","routing merge","obligation merge"],
    rejected:["broken draft","peer final","peer regression","pruned positives","scope change","routing miss","cycle",
      "reused final","alias final","peer prefix"],
    retainedTraces:saved.length, histories:history.length, rejectedHistories:history.filter(h=>h.includes("Rejected")).length
  },null,2))
} finally {
  server.stop(true)
  await rm(dir,{recursive:true,force:true})
}
