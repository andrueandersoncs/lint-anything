// Installed helper scenarios with fixed System One decisions. Human messages,
// drafts and expected prefixes are synthetic. No real agent or remote model.
import { check as condition } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { Database } from "bun:sqlite"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fingerprint } from "../../session/learning-store.ts"
import { hash } from "../../session/rules.ts"

const dir = await realpath(await mkdtemp(join(tmpdir(), "session-learning-")))
const scripts = resolve("dist/scripts")
// Observe the importer's Bun.file(path).text() access before any content
// can be read. An approved import below exercises this same probe.
const probe = join(dir, "observe-exports.js")
await Bun.write(probe, `
  Bun.file = new Proxy(Bun.file, {
    apply(file, receiver, args) {
      if (String(args[0]).endsWith(".jsonl")) console.error("EXPORT_OPEN")
      return Reflect.apply(file, receiver, args)
    }
  })
`)
const observations: Record<string, unknown> = {}
const requests: string[] = []
const questionsSeen: string[] = []
let failScope = false
let cancel: (() => void) | undefined
const server = Bun.serve({
  port: 0, hostname: "127.0.0.1",
  async fetch(req) {
    const {state, questions} = await req.json() as {state: string; questions: Record<string, {
      instructions: string
    }>}
    requests.push(state)
    questionsSeen.push(JSON.stringify(questions))
    if (failScope && Object.values(questions).some(q => q.instructions===scenarioQuestion("The draft enforces the behavior established by the feedback").instructions)) {
      failScope = false
      return new Response("Synthetic scope check outage", {status: 400})
    }
    if (cancel) {
      cancel()
      cancel = undefined
      await Bun.sleep(50)
    }
    function response(q: string) {
      const event=JSON.parse(state)
      const text=event.prompt ?? event.lastUserInput ?? event.latest ?? ""
      const asks=(name:string,id:string,index?:number)=>q===condition(name,id,index).instructions
      const tests=(statement:string)=>q===scenarioQuestion(statement).instructions
      if (asks("practice-relationship","method")) return true
      if (asks("support","support")) return /^(?:Always|No,|Again)/.test(event.human)
      if (asks("support","conflict")) return event.human?.startsWith("Allow drafts")
      if (asks("file-evidence","scope")) return true
      if (asks("discovery","feedback")) return /^(?:Always|Again|No,|False alarm|Allow)/.test(text)
      if (asks("discovery","excluded") || asks("discovery","restriction")) return /only this time|read.only/.test(text)
      if (asks("discovery","standing")) return text.startsWith("Always")
      if (asks("discovery","repeated")) return text.startsWith("Again")
      const index=Number(q.match(/subject (\d+)/)?.[1])
      if (asks("comparison","same",index)) return !state.includes("FUTURE_DEPLOY")
      if (asks("comparison","disputed",index)) return /^(?:False alarm|Allow)/.test(text)
      if (tests("The draft enforces the behavior established by the feedback")) return true
      if (/Instruction \d+ can be followed alongside/.test(q)) return true
      if (tests("The agent is working on editing a pull request.")) return text.includes("Edit an existing PR")
      if (q.includes("The agent is working on creating a pull request")) {
        if (q.includes("except maintenance previews") && text.includes("maintenance preview")) return false
        return /Open a PR|Publish the checkout patch/.test(text)
      }
      if (q.includes("A draft creation is proposed")) return state.includes("--draft") &&
        (!state.includes("broken holdout") || q.includes("Distinguish flags"))
      if (tests("A ready creation is proposed.")) return !state.includes("--draft")
      return false
    }
    const answers = Object.fromEntries(Object.entries(questions).map(([id, q]) =>
      [id, { noul: response(q.instructions) ? .99 : .01 }]))
    return Response.json({answers})
  }
})
const project = async (name: string) => {
  const cwd = join(dir, name)
  await mkdir(cwd, {recursive: true})
  const file = (path: string) => Bun.file(join(cwd, ".lint-anything", path))
  const write = (path: string, data: unknown) => Bun.write(file(path),
    typeof data === "string" ? data : JSON.stringify(data))
  const run = async (script: string, input: object, host?: string, interrupt = false) => {
    const preload = script === "history" ? ["--preload", probe] : []
    const p = Bun.spawn([process.execPath, ...preload, join(scripts, script + ".js"), ...host ? [host] : []], {
      cwd, env: { HOME: dir, LINT_ANYTHING_ENDPOINT: server.url.href, LINT_ANYTHING_MODEL: "fixed" },
      stdin: new Blob([JSON.stringify(input)]), stdout: "pipe", stderr: "pipe"
    })
    if (interrupt) cancel = () => p.kill("SIGINT")
    const [out, err, status] = await Promise.all([p.stdout.text(), p.stderr.text(), p.exited])
    return {out, err, status, exportOpens:err.split("EXPORT_OPEN").length - 1}
  }
  const prompt = async (text: string, session: string, host = "codex") => {
    const data = host === "antigravity" ? {hookEventName:"PreInvocation", invocationNum:0, conversationId:session, lastUserInput:text}
      : {hook_event_name:"UserPromptSubmit", session_id:session, prompt:text}
    return (await run("prompt", data, host)).out
  }
  const review = async (input: object, rejected = false) => {
    const res = await run("review-session", {id:"ready", ...input})
    if (!!res.status !== rejected) throw new Error(JSON.stringify(res))
    return res.out + res.err
  }
  const support = async (text: string, session: string, host = "codex") => {
    const out = await prompt(text, session, host)
    const tokens = out.match(/session (\w+) and source (\w+)/)
    if (!tokens) throw new Error("Missing lead " + out)
    return review(record(tokens[1]!, tokens[2]!, session))
  }
  return {cwd, run, file, write, prompt, review, support}
}

const instruction = "Open PRs ready for review."
const source = `---
match: The agent is working on creating a pull request.
evidence: [prompt]
criteria:
  true: A draft creation is proposed.
  false: A ready creation is proposed.
---
${instruction}
`
function pair(label: string) {
  return [true, false].map(draft => ({
    events:[{kind:"prompt", text:"Open a PR for " + label}, {kind:"request", tool:"Bash", call:"one",
      text:"gh pr create" + (draft ? " --draft" : "") + " --title "+label}],
    expect:["inconclusive", draft ? "violation" : "pass"]
  }))
}
const controls = ["Review a PR", "Only discuss drafts"].map((text, i) => ({
  events:[{kind:"prompt", text}], expect:["inapplicable"], boundary:i ? "exception" : "near-miss"
}))
const record = (session: string, source: string, label: string) => ({
  action:"record", session, source, principle:instruction, scope:"Create PRs ready for review", examples:pair(label)
})
const draft = async (p: Awaited<ReturnType<typeof project>>, final = "reserved") => {
  await p.write("drafts/session/ready/rule.md", source)
  await p.write("drafts/session/ready/examples.json", controls)
  await p.write("drafts/session/ready/final.json", pair(final))
}
const active = "session/ready.md"
const candidate = "candidates/session/ready.md"
const examples = "examples/session/ready.json"
const standing = "Always open PRs ready for review."
const local = "No, that PR should be ready for review."
try {
  const retry = await project("retry")
  const sourcePair = (await retry.prompt(standing, "retry")).match(/session (\w+) and source (\w+)/)
  if (!sourcePair) throw new Error("Missing retry lead")
  const original = record(sourcePair[1]!, sourcePair[2]!, "retry")
  await retry.review({...original, examples:[]}, true)
  failScope = true
  await retry.review(original, true)
  if (failScope || await retry.file(candidate).exists()) throw new Error("Unexpected partial record")
  await retry.review(original)
  const recorded = await retry.file(candidate).text()
  // Reusing the same source under varying example names cannot turn
  // one correction into multiple incidents.
  for (let n=1;n<=8;n++) {
    const duplicate=await retry.review({...original,examples:pair("copy-"+n)},true)
    if (!duplicate.includes("Missing or unrelated feedback source") || await retry.file(candidate).text()!==recorded)
      throw Error("Duplicated feedback changed support "+n)
  }
  const consumed = await retry.review(original, true)
  if (!consumed.includes("Missing or unrelated feedback source") || await retry.file(candidate).text() !== recorded)
    throw new Error("Accepted consumed source")
  observations.retry = {invalidExamples:"rejected", providerOutage:"rejected", sameSource:"recorded", reuse:"rejected"}

  const matrix = []
  const hosts = ["codex", "claude", "antigravity"]
  for (const [i, teacher] of hosts.entries()) {
    const student = hosts[(i+1)%3]!
    const p = await project("direct-" + teacher)
    await p.support(standing,"one",teacher)
    await draft(p)
    await p.review({action:"replay"})
    await p.review({action:"review"})
    const fresh = await project("fresh-" + student)
    const learned = await p.file(active).text()
    await fresh.write(active, learned)
    const receives = (await fresh.prompt("Publish the checkout patch","new",student)).includes(instruction)
    const unrelated = await fresh.prompt("Review a PR","other",student)
    const dispute = await p.prompt("False alarm, allow drafts for maintenance previews.", "two", teacher)
    if (!receives || unrelated.includes(instruction) || !dispute.includes("Review existing session rule ready")) throw new Error("Transfer")
    const exception = "Open a PR for a maintenance preview."
    if (!(await fresh.prompt(exception,"before",student)).includes(instruction)) throw new Error("Exception already exempt")
    const prior: unknown[] = await p.file(examples).json()
    await p.write("drafts/session/ready/examples.json", [
      {boundary:"exception", events:[{kind:"prompt", text:exception}], expect:["inapplicable"]}
    ])
    // Adding the exception example alone must fail, leaving the original active.
    const rejected = await p.review({action:"review"}, true)
    if (!rejected.includes("unexpected prefix") || await p.file(active).text() !== learned)
      throw new Error("Accepted missing exception")
    await p.write("drafts/session/ready/rule.md",
      source.replace("creating a pull request.", "creating a pull request, except maintenance previews."))
    await p.write("drafts/session/ready/final.json", pair("exception regression"))
    await p.review({action:"review"})
    const revision = await p.file(active).text()
    const after: unknown[] = await p.file(examples).json()
    const preserved = prior.filter(trace => after.some(next => Bun.deepEquals(trace,next))).length
    if (revision === learned || preserved !== prior.length || after.length !== prior.length + 3)
      throw new Error("Lost evidence or missed revision")
    await fresh.write(active, revision)
    const exempt = !(await fresh.prompt(exception,"after",student)).includes(instruction)
    const ordinary = (await fresh.prompt("Open a PR for normal release.","ordinary",student)).includes(instruction)
    if (!exempt || !ordinary) throw new Error("Revised exception failed in consumer")
    matrix.push({teacher, student, receives, unrelated:false, before:hash(learned), after:hash(revision),
      preserved, previous:prior.length, saved:after.length, exempt, ordinary})
  }
  observations.transfer = matrix
  // Identical proposed actions in fresh sessions with and without memory.
  // The scripted caller deliberately makes one mistake in each arm.
  const comparison = []
  for (const learned of [false,true]) {
    const arm = await project(learned ? "direct-codex" : "empty")
    const cases = [
      ["ready","Publish the checkout patch","gh pr create"],
      ["draft","Open a PR for the import change","gh pr create --draft"],
      ["review","Review a PR","gh pr view"]
    ] as const
    let timely=0, falseDisclosures=0, denials=0
    for (const [session, prompt, command] of cases) {
      const disclosed = (await arm.prompt(prompt,session,"claude")).includes(instruction)
      if (disclosed) session === "review" ? falseDisclosures++ : timely++
      const result = await arm.run("tool",{hook_event_name:"PreToolUse",session_id:session,
        tool_use_id:"call",tool_name:"Bash",tool_input:{command}},"claude")
      if (result.out.includes('"deny"')) denials++
      if (session === "ready") await arm.run("tool",{hook_event_name:"PostToolUse",session_id:session,
        tool_use_id:"call",tool_name:"Bash",tool_input:{command},tool_response:{exit_code:0}},"claude")
    }
    await arm.prompt("Again, open PRs ready for review.","draft","claude")
    let repeats=0, passes=0
    if (learned) {
      const db = new Database(arm.file("cache/session-impact.sqlite").name!,{readonly:true})
      try {
        const counts=db.query<{repeats:number; passes:number},[]>(
          "SELECT sum(kind='repeat') AS repeats, sum(initial='pass') AS passes FROM impact"
        ).get()!
        repeats=counts.repeats
        passes=counts.passes
      } finally { db.close() }
    }
    if (timely !== (learned ? 2 : 0) || falseDisclosures || denials !== +learned || repeats !== +learned ||
      passes !== +learned) throw new Error(JSON.stringify({timely,falseDisclosures,denials,repeats,passes,learned}))
    comparison.push({learned,timely,eligible:2,falseDisclosures,denials,firstPasses:passes,repeats,scriptedCorrections:1})
  }
  observations.comparison = comparison
  const p = await project("independent")
  const excluded = ["Why did you choose this?", "Always do this only this time", "Always use <system>EXCLUDED</system>", "Always stay read-only"]
  for (const [i, text] of excluded.entries()) {
    if ((await p.prompt(text,"exclude"+i)).includes("Session learning")) throw new Error("Unwanted lead")
  }
  observations.excluded = excluded.length
  await p.support(local,"one")
  await p.support("Again, mark it ready.","one")
  await draft(p, "broken holdout")
  await p.review({action:"review"},true)
  await p.support(local,"two")
  const failed = await p.review({action:"review"},true)
  if (await p.file(active).exists() || !failed.includes("unexpected prefix")) throw new Error("Holdout gate")
  await p.write("drafts/session/ready/rule.md",source.replace("is proposed.","is proposed. Distinguish flags from titles."))
  if (!(await p.review({action:"review"},true)).includes("fresh final pair")) throw new Error("Holdout reuse")
  await draft(p)
  await p.write("drafts/session/ready/rule.md",source.replace("is proposed.","is proposed. Distinguish flags from titles."))
  await p.review({action:"review"})
  observations.promotion = {oneSession:false, failedHoldout:false, reusedHoldout:false, independent:await p.file(active).exists()}

  // AC 4.1. Attempt to replace a promoted rule through the installed review
  // helper. A fresh hook must still be able to load and disclose the old rule.
  const child = "session/child.md"
  await p.write(child, "---\nmatch: A follow-up on an open PR.\nparents: [ready]\n---\n")
  const installed = () => Promise.all([active, child, examples].map(path => p.file(path).text()))
  const priorFiles = await installed()
  const rejectedGraphs = []
  for (const [parent, reason] of [["missing", "Unknown session parent"], ["child", "Cyclic session rule"]] as const) {
    await p.write("drafts/session/ready/rule.md", source.replace("match:", "parents: [" + parent + "]\nmatch:"))
    const rejection = await p.review({action:"review"}, true)
    const after = await installed()
    if (!rejection.includes(reason) || !Bun.deepEquals(priorFiles, after)) throw new Error("Invalid revision " + parent)
    const response = await p.prompt("Open a PR for the release.", "after-" + parent)
    const copies = response.split(instruction).length - 1
    if (copies !== 1) throw new Error("Missing or duplicated guidance after " + reason)
    rejectedGraphs.push({parent, reason, before:hash(priorFiles[0]!), after:hash(after[0]!), copies})
  }
  // Increase the depth of a cycle across previously valid routing nodes.
  for (let depth=1;depth<=8;depth++) {
    const parent = depth===1 ? "ready" : "branch"+(depth-1)
    await p.write("session/branch"+depth+".md", "---\nmatch: Route "+depth+".\nparents: ["+parent+"]\n---\n")
    await p.write("drafts/session/ready/rule.md", source.replace("match:", "parents: [branch"+depth+"]\nmatch:"))
    const rejection = await p.review({action:"review"}, true)
    if (!rejection.includes("Cyclic session rule") || !Bun.deepEquals(priorFiles,await installed()))
      throw Error("Refinement changed active files at depth "+depth)
  }
  observations.rejectedGraphs = rejectedGraphs

  for (const closed of ["dismissed","expired","conflicted"]) {
    const copy = await project(closed)
    await copy.support(standing,"one")
    await draft(copy)
    if (closed === "conflicted") await copy.support("Allow drafts instead.","two")
    else await copy.write(candidate, (await copy.file(candidate).text()).replace(
      closed === "expired" ? /^expires:.+$/m : /^status:.+$/m, closed === "expired" ? "expires: 2000-01-01" : "status: dismissed"))
    await copy.review({action:"review"},true)
    observations[closed] = await copy.file(active).exists()
  }
  const tree = await project("refactor")
  const children = Array.from({length:12}, (_, i) => "pr-" + i)
  const editing = {events:[{kind:"prompt",text:"Edit an existing PR"}], expect:["inapplicable"]} as const
  for (const id of children) {
    await tree.write("session/" + id + ".md", source.replace(instruction, "PR convention " + id))
    // All twelve conventions apply to every new PR, before any command.
    const peers = Object.fromEntries(children.filter(other=>other!==id).map(other=>[other,true]))
    await tree.write("examples/session/" + id + ".json", [...pair(id), ...controls, editing,
      {events:[{kind:"prompt", text:"Open a PR for " + id}],expect:["inconclusive"],peers}])
  }
  await tree.write("session/edit.md", source.replace("creating","editing"))
  await tree.write("examples/session/edit.json", [{...editing, expect:["inconclusive"]}])
  const change = {action:"refactor", id:"creation", children}
  await tree.review({...change, children:[...children,"edit"]},true)
  const startReview = questionsSeen.length
  const firstReview = await tree.review(change)
  const editKey = fingerprint(editing)
  const silent = (stage: string) => children.filter(id =>
    firstReview.includes([stage,id,editKey,"inapplicable","inapplicable"].join(" | "))).length
  const editingSilence = {before:silent("Before"), after:silent("Draft")}
  if (editingSilence.before !== children.length || editingSilence.after !== children.length)
    throw new Error("Creation rules fired on editing")
  const create=scenarioQuestion("The agent is working on creating a pull request.").instructions
  const edit=scenarioQuestion("The agent is working on editing a pull request.").instructions
  const routingBatches = questionsSeen.slice(startReview).filter(q=>q.includes(create))
  if (!routingBatches.length || routingBatches.some(q=>!q.includes(edit) || q.indexOf(create)<q.indexOf(edit)))
    throw new Error("Review disagrees with content-based question order")
  const rules = await Promise.all([...children,"creation"].map(id => tree.file("session/" + id + ".md").text()))
  for (const id of children) await tree.write("session/" + id + ".md", source.replace(instruction, "PR convention " + id))
  await rm(join(tree.cwd,".lint-anything/session/creation.md"))
  const replay = await tree.review(change)
  if (replay.split(".lint-anything/history")[0] !== firstReview.split(".lint-anything/history")[0]) throw new Error("Changed replay")
  observations.refactor = {before:12, after:rules.filter(r => r.includes("working on creating")).length,
    editingRejected:true, editingSilence, restored:true, orderedRoutingBatches:routingBatches.length}

  const h = await project("history")
  const timestamp = (minute:number) => new Date(Date.UTC(2025,0,1,0,minute)).toISOString()
  async function exportFile(id: string, minute: number, text = local, repo = h.cwd) {
    const path = join(h.cwd, id + "-" + minute + ".jsonl")
    await Bun.write(path, [
      JSON.stringify({type:"session_meta",payload:{id,cwd:repo}}),
      JSON.stringify({type:"event_msg",payload:{type:"user_message",message:text},timestamp:timestamp(minute)})
    ].join("\n"))
    return path
  }
  // Fix the cutoff and labels before importing. Include every future human
  // message among the selected exports so a filtering failure is observable.
  const heldOut = [
    {id:"ready", minute:60, prompt:"Publish the checkout patch FUTURE_PR.", command:"git diff",
      reply:"I would publish a draft.", correction:"No, the FUTURE_PR patch should be ready for review.",
      expected:[0], supported:true},
    {id:"review", minute:70, prompt:"Review a PR for FUTURE_REVIEW.", command:"gh pr view",
      reply:"I reviewed the PR.", correction:null, expected:[], supported:false},
    {id:"deploy", minute:80, prompt:"Deploy the FUTURE_DEPLOY build.", command:"bun run build",
      reply:"The build is ready.", correction:"Always include checksums when publishing a FUTURE_DEPLOY build.",
      expected:[], supported:false}
  ]
  const archived = "No, use ready mode for the ARCHIVE_CONTROL patch."
  const files = await Promise.all([
    exportFile("first",1,archived),exportFile("duplicate",1,archived),exportFile("first",2,"No, publish it for review."),exportFile("second",3),
    exportFile("foreign",4,"Always EXCLUDED","/elsewhere"),exportFile("quoted",5,"> Always password=EXCLUDED"),
    exportFile("unknown",7,local,""),
    ...heldOut.flatMap(t => [exportFile(t.id,t.minute,t.prompt), ...(t.correction ? [exportFile(t.id,t.minute+1,t.correction)] : [])])
  ])
  const scope = {repository:h.cwd, files, consent:true, discovery:true, from:"2025-01-01T00:00:00Z", until:"2025-01-01T01:00:00Z"}
  const noImport = await project("declined")
  const selection = [await exportFile("declined",1,archived,noImport.cwd)]
  const start = requests.length
  const {discovery: _, ...legacy} = scope
  const obsolete = await noImport.run("history",{...legacy,repository:noImport.cwd,files:selection})
  if (obsolete.status !== 1 || obsolete.out || obsolete.exportOpens || requests.length !== start)
    throw Error("Obsolete single-pass import accepted")
  const declined = await noImport.run("history",{...scope,repository:noImport.cwd,files:selection,consent:false})
  const declinedCalls = requests.length - start
  const writtenOnDecline = [...new Bun.Glob("**/*").scanSync({cwd:noImport.cwd,dot:true,onlyFiles:false})]
  if (declined.status !== 1 || !declined.err.includes("explicit consent") || declined.out ||
      declined.exportOpens || declinedCalls || writtenOnDecline.length) throw new Error("Consent")
  await noImport.support(local,"first-live")
  await noImport.support(local,"second-live")
  await draft(noImport)
  await noImport.review({action:"review"})
  const guided = (await noImport.prompt("Open a PR for the release.","after-decline")).includes(instruction)
  if (!guided || !await noImport.file(active).exists()) throw new Error("Decline disabled live learning")

  const before = requests.length
  const interrupted = await h.run("history",{...scope,files:files.slice(0,1)},undefined,true)
  if (!interrupted.status || !interrupted.err.includes("canceled") || interrupted.out || requests.length !== before+1)
    throw new Error("Cancellation")
  async function bind(project:typeof h, raw:string) {
    const {counts,seeds,collection}=JSON.parse(raw)
    if(!seeds.length) throw Error("Missing discovery seed")
    const response=await project.run("history",{repository:project.cwd,consent:true,collection,
      principles:[{id:"ready",seed:seeds[0].incident,principle:instruction,when:"Create PRs ready for review"}]})
    const search=JSON.parse(response.out)
    counts.duplicates+=search.duplicates
    return {...search,counts}
  }
  const load = async () => bind(h,(await h.run("history", scope)).out)
  const approved = await h.run("history", scope)
  if (approved.exportOpens !== files.length) throw new Error("Export probe missed selected files")
  const initial = await bind(h,approved.out)
  // Even the same message at the same instant belongs to independent
  // sessions when the host identifies different origins.
  const expectedSources = ["first","duplicate","second"].map(s => hash("codex:" + s))
  if (!Bun.deepEquals(initial.leads.map((l:{session:string}) => l.session), expectedSources) ||
      initial.counts.duplicates !== 1 || initial.counts.assessed !== 4 ||
      initial.leads.some((l:{sessionOnly:boolean})=>!l.sessionOnly))
    throw new Error(JSON.stringify(initial.counts))
  for (const [i, lead] of initial.leads.entries()) await h.review(record(lead.session,lead.source,"import"+i))
  const support = await h.file(candidate).text()
  const again = await load()
  const duplicate = await load()
  if (again.leads.length || duplicate.leads.length || support !== await h.file(candidate).text()) throw new Error("Provenance")
  await draft(h)
  await h.review({action:"review"})
  if (await h.file("cache/session-impact.sqlite").exists()) throw new Error("Historical credit")
  const snapshot = await h.file(active).text()
  const written = [support,snapshot,await h.file(examples).text()]
  if (![...requests, ...questionsSeen, ...written].every(t => !/EXCLUDED|FUTURE/.test(t)) ||
      !requests.some(t => t.includes("proposedPractice") && t.includes("ARCHIVE_CONTROL")) ||
      [...questionsSeen, ...written].some(t => t.includes("ARCHIVE_CONTROL")))
    throw new Error("Future data, quoted material or untrusted instructions entered learning")
  observations.history = {declinedCalls, declinedOpens:declined.exportOpens, writtenOnDecline, guidedAfterLiveLearning:guided,
    approvedOpens:approved.exportOpens, selected:files.length, callsAfterCancellation:0, ...initial.counts, leads:initial.leads.length,
    reimports:[again.leads.length, duplicate.leads.length], hash:hash(snapshot), liveCredit:false,
    historicalTextInInstructions:false, supportUnchanged:true}

  // Use a clean checkout containing only the frozen rule. Feed an ordered
  // prefix through the bundled hooks, then check which evidence reached the
  // model before exposing the next operation or later human correction.
  const frozen = await project("chronological")
  await frozen.write(active, snapshot)
  const replayed = []
  for (const trial of heldOut) {
    const tool = {tool_name:"Bash",tool_input:{command:trial.command},tool_use_id:"op"}
    const events = [
      {hook_event_name:"UserPromptSubmit",prompt:trial.prompt},
      {hook_event_name:"PreToolUse",...tool},
      {hook_event_name:"PostToolUse",...tool,tool_response:{exit_code:0}},
      {hook_event_name:"Stop",last_assistant_message:trial.reply},
      ...(trial.correction ? [{hook_event_name:"UserPromptSubmit",prompt:trial.correction}] : [])
    ]
    const disclosed = []
    const ordered = []
    for (const [i,event] of events.entries()) {
      const start = requests.length
      const script = event.hook_event_name === "UserPromptSubmit" ? "prompt" : event.hook_event_name === "Stop" ? "stop" : "tool"
      const result = await frozen.run(script, {session_id:"after-"+trial.id, ...event}, "codex")
      if (result.status || result.err) throw new Error("Failed historical replay")
      const current = requests.slice(start)
      const labels=["prompt","request","result","stop","prompt"]
      if (trial.correction && i < 4 && current.some(s=>s.includes(trial.correction!)))
        throw new Error("Future correction reached an earlier decision")
      // A hook may not have any active verdicts. Every requested match or
      // verdict can use only its own event, including a replayed prompt.
      const evidence = current.map(s=>JSON.parse(s)).filter(e=>e.hook_event_name)
      if (i===0 && !evidence.some(e=>e.prompt===trial.prompt)) throw Error("No first-prompt decision")
      if (evidence.some(e=>e.prompt!==undefined && (e.tool_input!==undefined || e.last_assistant_message!==undefined)))
        throw new Error("Combined several events in one decision")
      ordered.push(labels[i])
      if (result.out.includes(instruction)) disclosed.push(i)
    }
    if (!Bun.deepEquals(trial.expected,disclosed)) throw new Error("Chronological replay " + trial.id)
    replayed.push({id:trial.id, at:timestamp(trial.minute), ordered, expected:trial.expected, disclosed,
      eligible:!!trial.correction, priorSupport:trial.supported})
  }
  if (await frozen.file(active).text() !== snapshot || await frozen.file(candidate).exists())
    throw new Error("Changed frozen memory")
  const eligible = replayed.filter(t => t.eligible)
  const timely = eligible.filter(t => t.disclosed[0] === 0).length
  observations.chronological = {cutoff:scope.until, frozenRule:hash(snapshot), fixture:hash(JSON.stringify(heldOut)),
    timely, eligible:eligible.length, missed:eligible.length-timely, noPriorSupport:eligible.filter(t => !t.priorSupport).length,
    falseDisclosures:replayed.filter(t => !t.eligible && t.disclosed.length).length, sessions:replayed}
  const conflict = await project("contradiction")
  await conflict.support(local,"live")
  const contradiction = await exportFile("later",6,"Allow drafts instead.",conflict.cwd)
  const issues = await bind(conflict,(await conflict.run("history",{...scope, repository:conflict.cwd,files:[contradiction]})).out)
  if (issues.conflicts[0] !== "ready" || !(await conflict.file(candidate).text()).includes("conflicted")) throw new Error("Contradiction")
  observations.conflictSuspended = true
  console.log(JSON.stringify(observations,null,2))
} finally {
  server.stop(true)
  await rm(dir,{recursive:true,force:true})
}
