// AC 1.3, 5.1 and 5.2. Only synthetic directories, JSONL and loopback
// requests. Run the packed importer exactly as a local agent would.
import { mkdir, mkdtemp, realpath, rename, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../package.json"
import type { Event } from "../../session/types.ts"

const root = await realpath(await mkdtemp(join(tmpdir(), "history-worktrees-")))
const main = join(root, "main")
const git = join(main, ".git")
const packed = join(root, "package")
const archive = join(root, "candidate.tgz")
const input = join(root, "history.jsonl")
const sent: string[] = []
const model = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const body = await req.text()
    sent.push(body)
    // No lesson is proposed. The study concerns the evidence received.
    const ids = Object.keys(JSON.parse(body).questions)
    return Response.json({ answers: Object.fromEntries(ids.map(id => [id, { noul: .01 }])) })
  }
})

// Reproduce ordinary absolute worktree registrations without creating
// worktrees, invoking Git or touching its configuration.
async function linked(name: string) {
  const path = join(root, name)
  const admin = join(git, "worktrees", name)
  await Bun.write(join(path, ".git"), "gitdir: " + admin + "\n")
  await Bun.write(join(admin, "gitdir"), join(path, ".git") + "\n")
  await Bun.write(join(admin, "commondir"), "../..\n")
  return path
}

const stamp = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString()
const row = (minute: number, payload: object, type = "event_msg") => ({ timestamp:stamp(minute), type, payload })
const thread = "EXCLUDED_thread", call = "EXCLUDED_call"
const header = (cwd: string, extra = {}) => row(0, { id:thread, cwd, ...extra }, "session_meta")
const turn = (cwd: string) => row(1, { cwd }, "turn_context")
const prompt = "Check the change.", feedback = "Use the other mode next time."
const human = (minute: number, text: string, extra = {}) => row(minute, {
  type:"item_completed", thread_id:thread, item:{ type:"UserMessage", id:"message-"+minute,
    content:[{ type:"text", text, text_elements:[] }], ...extra }
})
const command = (workdir: string, name = "exec_command") => row(3, {
  type:"function_call", name, call_id:call, arguments:JSON.stringify({cmd:"git status EXCLUDED_arg",workdir})
}, "response_item")
const result = (cwd: string, type = "CommandExecution", at = 4) => row(at, {
  type:"item_completed", thread_id:thread, item:{ type, id:call, cwd,
    status:"completed", exit_code:0, aggregated_output:"EXCLUDED_output" }
})
const exchange = (cwd: string, target: string, outcome = target) => [
  header(cwd), turn(cwd), human(1,"> EXCLUDED_person@example.invalid"),
  human(2,prompt), command(target), result(Bun.pathToFileURL(outcome + "/").href),
  row(5, { type:"agent_message", phase:"final_answer", message:"I checked the change." }), human(6,feedback)
]
// Keep the thread, tool, call ID and event ordering identical. Only the
// declared turn of the completion or final answer changes in the stale runs.
function withTurns(staleAt?: 4 | 5) {
  return exchange(main,main).map(event => {
    if (event.type !== "event_msg") return event
    const turn_id = staleAt && event.timestamp === stamp(staleAt) ? "stale" :
      event.timestamp === stamp(6) ? "correction" : event.timestamp === stamp(1) ? "screened" : "operation"
    return { ...event, payload:{...event.payload,turn_id} }
  })
}
type Expect = "local" | "scoped" | "unavailable" | "invalid"
const counts = { local:0, scoped:0, unavailable:0, invalid:0 }
async function run(label: string, expected: Expect, cwd: string, rows: object[], commandWorktrees?: string[],
                   contextConsent = true) {
  await Bun.write(input, rows.map(r=>JSON.stringify(r)).join("\n"))
  const start = sent.length
  const scope = { consent:true, discovery:true, contextConsent, repository:cwd, commandWorktrees, files:[input], from:stamp(0), until:stamp(7) }
  const child = Bun.spawn([process.execPath, "--no-env-file", join(packed,"skills/lint-anything/scripts/history.js")], {
    cwd, stdin:new Blob([JSON.stringify(scope)]), stdout:"pipe", stderr:"pipe", timeout:8000,
    env:{ HOME:root, PATH:root, LINT_ANYTHING_MODEL:"fixture", LINT_ANYTHING_ENDPOINT:model.url.href }
  })
  const [status,out,err] = await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  const requests = sent.slice(start)
  const check = (ok: unknown, reason: string) => { if (!ok) throw Error(label + " " + reason) }
  check(![out,err,...requests].some(s=>s.includes("EXCLUDED") || s.includes(root)), "leaked evidence")
  check(status === (expected === "invalid" ? 1 : 0), "unexpected exit " + status)
  counts[expected]++
  if (expected==="invalid") return check(!requests.length && !out,"invalid consent reached provider")
  const report = JSON.parse(out)
  check(!report.seeds.length && !report.conflicts?.length && !report.review?.length, "unexpected records")
  if (expected==="unavailable")
    return check(report.counts.unavailable===1 && !report.counts.assessed && !requests.length,"accepted foreign evidence")
  const evidence = requests.map(body=>JSON.parse(JSON.parse(body).state.split("\n")[1])).filter(e=>"latest" in e)
  check(report.counts.assessed===2 && report.counts.excluded===1 && !report.counts.unavailable &&
    Bun.deepEquals(evidence.map(e=>e.latest),[prompt,feedback]) && !evidence[0].prior.length, "lost prompt")
  const prior: Event[] = evidence[1].prior
  if (expected==="local")
    check(report.counts.withActions===1 && Bun.deepEquals(prior.map(e=>e.kind),["prompt","request","result","stop"]) &&
      prior[1]?.text==="git status" && prior[2]?.success && prior[1].call===prior[2].call, "lost local evidence")
  else check(!report.counts.withActions && !prior.length, "forwarded out-of-scope context")
}

try {
  await mkdir(packed)
  await Bun.$`bun pm pack --ignore-scripts --quiet --filename ${archive}`.quiet()
  await Bun.$`tar -xzf ${archive} -C ${packed} --strip-components=1`.quiet()
  const branch = await linked("branch one"), other = await linked("second")
  const foreign = join(root,"outside"), alias = join(root,"alias")
  await mkdir(join(foreign,".git"),{recursive:true})
  await symlink(branch,alias)
  const cross = exchange(main,branch), same = exchange(main,main)
  await run("same", "local", main, same)
  await run("default", "unavailable", main, cross)
  await run("unlisted", "unavailable", main, cross, [other])
  await run("main to branch", "scoped", main, cross, [branch])
  await run("branch to main", "scoped", branch, exchange(branch,main), [main])
  await run("sibling", "scoped", branch, exchange(branch,other), [other])
  await run("human only", "scoped", main, cross, [branch], false)
  await run("only request in linked tree", "scoped", main, exchange(main,branch,main), [branch])
  await run("only completion in linked tree", "scoped", main, exchange(main,main,branch), [branch])
  await run("linked turn", "local", main, withTurns())
  await run("wrong turn on command completion", "scoped", main, withTurns(4))
  await run("wrong turn on final answer", "scoped", main, withTurns(5))

  const start = [header(main),turn(main),human(2,prompt)]
  const rejected: Record<string,object[]> = {
    earlyTurn:[turn(foreign),...start],
    earlyRequest:[command(foreign),...start],
    earlyResult:[result(foreign),...start],
    session:[header(branch),human(2,prompt)],
    turn:[header(main),turn(branch),human(2,prompt)],
    user:[header(main),human(2,prompt,{cwd:branch})],
    fork:[header(main,{forked_from_id:"parent"}),human(2,prompt)],
    subagent:[header(main,{source:{subagent:{}}}),human(2,prompt)],
    file:[...start,result(branch,"FileChange")],
    otherTool:[...start,command(branch,"read_file")],
    patch:[...start,command(branch,"apply_patch")],
    foreignPatch:[...start,command(foreign,"apply_patch")],
    argument:[...start,command(foreign)],
    result:[...start,result(foreign)],
    alias:[...start,result(alias)],
    outside:[...start,result(foreign,"CommandExecution",7)],
    claude:[{type:"user",timestamp:stamp(2),sessionId:"a",cwd:branch,message:{role:"user",content:prompt}}],
    antigravity:[{hookEventName:"PreInvocation",timestamp:stamp(2),workspaceRoot:branch,
      conversationId:"b",invocationNum:0,lastUserInput:prompt}]
  }
  for (const [label,rows] of Object.entries(rejected))
    await run(label,"unavailable",main,rows,[branch])
  const broken = await linked("broken")
  await Bun.write(join(git,"worktrees","broken","gitdir"), join(other,".git")+"\n")
  const wrong = await linked("wrong")
  await Bun.write(join(git,"worktrees","wrong","commondir"), join(foreign,".git")+"\n")
  const indirect = await linked("indirect")
  await rename(join(indirect,".git"),join(root,"pointer"))
  await symlink(join(root,"pointer"),join(indirect,".git"))
  const indirectBack = await linked("back")
  const pointer = join(git,"worktrees","back","gitdir")
  await rename(pointer,pointer+"-original")
  await symlink(pointer+"-original",pointer)
  for (const bad of [foreign,alias,broken,wrong,indirect,indirectBack])
    await run("invalid registration "+bad.slice(root.length),"invalid",main,same,[branch,bad])
  console.log({version,bun:Bun.version,...counts,requests:sent.length,excludedMarkers:0})
} finally {
  model.stop(true)
  await rm(root,{recursive:true,force:true})
}
