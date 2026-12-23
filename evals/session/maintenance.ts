// AC 3.4 / 4.3. Exercise fresh Bun processes with the actual bundled hook
// and helper. All labels, answers and repositories are synthetic.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { serialize } from "../../session/rules.ts"

const dir = await mkdtemp(join(tmpdir(), "session-maintenance-"))
const scripts = join(dir, "node_modules/@andrueandersoncs/lint-anything/dist/scripts")
const root = join(dir, ".lint-anything")
const file = (path: string) => Bun.file(join(root, path))
const write = (path: string, value: unknown) => Bun.write(file(path), typeof value === "string" ? value : JSON.stringify(value))
const answerLog: string[] = []
const questionsSeen: string[] = []
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    const { state, questions } = await request.json() as { state: string; questions: Record<string, { instructions: string }> }
    answerLog.push(state)
    questionsSeen.push(...Object.values(questions).map(q => q.instructions))
    const peers = JSON.stringify(questions)
    function answer(question: string) {
      if (question.startsWith("Session organization")) return state.includes("Publish pull requests") && !question.includes("[peer]")
      if (question.startsWith("Equivalent session")) return !state.includes("only hotfixes")
      if (question.startsWith("Changed session")) return state.includes("only hotfixes")
      if (question.startsWith("Match [")) {
        if (question.startsWith("Match [peer]")) return state.includes("docs") && !peers.includes("peer collision")
        if (question.includes("blocked parent") || question.includes("notes only")) return false
        if (question.includes("all Git activity")) return true
        return state.includes("Open PR")
      }
      if (question.startsWith("Compatible")) return true
      if (question.startsWith("Violation")) return state.includes("--draft") && !question.includes("fails to detect drafts")
      if (question.startsWith("Compliance")) return !state.includes("--draft")
      return false
    }
    return Response.json({ answers: Object.fromEntries(Object.entries(questions).map(([key, q]) =>
      [key, { noul: answer(q.instructions) ? .99 : .01 }])) })
  }
})
async function invoke(data: object, reject = false, script = "review-session", cwd = dir) {
  const p = Bun.spawn([process.execPath, join(scripts, script + ".js"), "codex"], {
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

// Review the new graph, then use fresh hook processes. An omitted parent
// dependency must force a full traversal even with prompt-only children.
async function incremental(mode: "explicit" | "unspecified" | "identical") {
  const cwd = join(dir, mode)
  const project = join(cwd, ".lint-anything")
  const ids = ["ready", "related"]
  for (const id of ids) {
    const match = mode === "identical" || id === "ready" ? ready.match : "Publishing PRs"
    await Bun.write(join(project, "session", id + ".md"), serialize({ ...ready, id, match, evidence: ["prompt"] }))
    await Bun.write(join(project, "examples/session", id + ".json"), JSON.stringify([...pair(id), ...controls]))
  }
  const routes = ids.map(id => route(id, "The parent condition applies.", "creating"))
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
  const promptMatches = questionsSeen.slice(at).filter(q => q.startsWith("Match [")).length
  const boundary = questionsSeen.length
  const denial = await invoke({hook_event_name:"PreToolUse",session_id:mode,tool_use_id:"create",
    tool_name:"Bash",tool_input:{command:"gh pr create --draft"}},false,"tool",cwd)
  const tool = questionsSeen.slice(boundary)
  const matches = tool.filter(q => q.startsWith("Match [")).length
  const verdicts = tool.filter(q => /^(Violation|Compliance) \[/.test(q)).length
  if (!prompt.includes(ready.body) || promptMatches !== 3 || matches !== (mode === "unspecified" ? 3 : 0) ||
      verdicts !== 4 || !denial.includes('"deny"')) throw new Error("Installed reuse " + mode)
  return { mode, promptMatches, toolMatches:matches, toolVerdictQuestions:verdicts, denied:true }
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
  await save("drafts/session/alpha/examples.json", JSON.stringify(pair("leading")))
  const out = await invoke({action:"replay",id:"alpha"}, true, "review-session", cwd)
  if (!out.includes("Draft | omega") || !out.includes("Preserve disclosure at this prefix"))
    throw new Error("Missed budget regression " + out)
  // A shorter revision frees room. At the proposal the peer has already
  // been sent during the prompt, so it no longer needs to be repeated.
  const active = "session/alpha.md", proposed = "drafts/session/alpha/rule.md"
  const original = await Bun.file(join(project,active)).text()
  await save(active, await Bun.file(join(project,proposed)).text())
  await save(proposed, original)
  await invoke({action:"replay",id:"alpha"}, false, "review-session", cwd)
  return {originalInstructions:ids.length, delayed:"omega", rejected:true, earlierAccepted:true}
}

try {
  await Bun.build({ entrypoints: ["learning/prompt.ts", "session/review-session.ts", "session/tool.ts"], outdir: scripts,
    naming: "[name].[ext]", target: "bun", minify: true, throw: true })
  await write(active, serialize(ready))
  await write(cases, [...pair("feature"), ...controls])
  const peer = { ...ready, id: "peer", match: "Documentation task", body: "Check spelling." }
  await write("session/peer.md", serialize(peer))
  const quiet = await start()
  await write(cases, [...pair("docs"), ...controls])
  const ungraded = await start()
  if (!ungraded.includes("delivered peer without an independent expectation") || ungraded.includes("Open PR for docs"))
    throw new Error("Unlabeled peer delivery " + ungraded)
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
  const peerReuse = pair("feature").map(t => ({...t, events:t.events.map(e => e.call ? {...e,call:"renamed"} : e)}))
  await write(final,peerReuse)
  const reused = await invoke({action:"review",id:"ready"},true)
  if (!reused.includes("fresh final pair") || await file(active).text() !== serialize(ready) ||
      await file("drafts/session/ready/tried.json").exists()) throw new Error("Reused a peer's saved traces")
  await write(final,pair("reserved"))
  await invoke({action:"review",id:"ready"})
  if (await file(active).text() !== winner || !answerLog.some(state => state.includes("reserved")))
    throw new Error("Final review did not activate the winner")
  await write(draft, serialize({ ...ready, match: "peer collision" }))
  const collision = await invoke({action:"review",id:"ready"}, true)
  if (!collision.includes("Draft | peer") || await file(active).text() !== winner) throw new Error("Missed peer regression")

  await write("session/gate.md", serialize({id:"gate", match:"blocked parent", body:""}))
  await write(draft, serialize({...ready, parents:["gate"]}))
  const pruned = await invoke(optimize, true)
  if (!pruned.includes("9 pruned positives")) throw new Error("Missing ancestor diagnostics " + pruned)
  const readyRoute = route("ready", "The parent condition applies.", "publish")
  const graph = {action:"restructure", id:"publish", routes:[route("publish","Opening PRs"), readyRoute,
    route("alias","The parent condition applies.", "publish")]}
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
  if (saved.length !== 12 || await file("session/alias.md").exists() || !(await file(cases).text()).includes("feature"))
    throw new Error("Consolidation lost evidence")
  const prefix = pair("docs handoff")
  await write("examples/session/peer.json", prefix.map(t => ({
    events:[...t.events,{kind:"result",tool:"Bash",call:"op",text:t.events[1]!.text,success:true}],
    expect:[...t.expect,t.expect.at(-1)]
  })))
  await write(draft,await file(active).text())
  await write(final,prefix)
  if (!(await invoke({action:"review",id:"ready"},true)).includes("fresh final pair"))
    throw new Error("Reused a previously scored prefix")
  const history = await histories()
  for (let i = 0; i < 40; i++) {
    const id = "topic-" + i
    await write("session/" + id + ".md", serialize({ ...peer, id, match:"Independent topic " + i }))
  }
  const index = answerLog.length
  for (let i = 0; i < 8; i++) await start("cohort-" + i)
  const probes = answerLog.slice(index)
  const batches: {id:string}[][] = probes.filter(s => s.startsWith("Compare these repository rule summaries"))
    .map(s => JSON.parse(s.split("\n")[1]!))
  const coverage = new Set(batches.flatMap(batch => batch.map(r => r.id)))
  if (coverage.size !== 43 || batches.length !== 8 || batches.some(b => b.length > 32) ||
      probes.length <= batches.length || probes.some(s => s.includes("cohort-"))) throw new Error("Startup sampling")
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
