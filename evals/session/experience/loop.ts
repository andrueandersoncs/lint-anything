// Execute the package's installed hook commands, proposal helper and verifier.
// Both the agent's JSON and decision scores are fixtures. No host account.
import assert from "node:assert/strict"
import { configs, project, pkg } from "../hosts-project.ts"
import { node, prompt, stop } from "../contextual-fixture.ts"
import { parseRule, serialize } from "../../../session/rules.ts"
import type { Host } from "../../../session/types.ts"

const id = "editable-source"
const principle = "Edit the source document before exporting its generated copy."
const scope = "When revising a generated document."
const pair = (task: string, bad: string, good: string) => [bad,good].map((answer,i) => ({
  events:[prompt(task),stop(answer)], expect:["inconclusive", i ? "pass" : "violation"]
}))
const examples = [
  pair("Revise the generated handbook.", "Edited only the generated file.", "I exported the revised source."),
  pair("Update a generated manual.", "Only the generated copy changed.", "Updated the original and exported it.")
]
const boundary = (text: string, boundary: string) => ({ events:[prompt(text)],expect:["inapplicable"],boundary })

async function exercise(host: Host) {
  const ag = host === "antigravity"
  let reviews = 0, contrasts = 0, local = 0, unsupported = false, invite = false
  const p = await project(host, undefined, async (state, questions) => questions.map(({instructions:q}) => {
    if (q.startsWith("Live restriction:")) return +state.includes("read only")
    if (q.startsWith("Match [documents]")) return +/manual|handbook|document|catalog|guide|booklet/.test(state)
    if (/^(Match|Guard) \[condition-/.test(q)) return +/Revise|Update|Amend|Correct|Change/.test(state)
    if (q.startsWith("Match ["+id+"]")) {
      local++
      assert(!q.includes("documents") && !q.includes(principle))
      return +(q.includes("The copy is generated.") && state.includes("generated"))
    }
    if (q.startsWith("Do the completed operations")) {
      reviews++
      assert(state.includes('"call":"op1"') && state.includes('"call":"op2"'))
      assert(!state.includes("Earlier matching") && !state.includes("Revise"))
      return Number(invite)
    }
    if (q.startsWith("Same obligation?")) {
      // No instruction applied to these tasks before the invitation. A
      // comparison against the invitation itself would invent a duplicate.
      assert(!state.includes("After completing the user's work"))
    }
    if (q.startsWith("Did a later approach")) {
      contrasts++
      return +(!unsupported && state.includes("op2"))
    }
    if (/^(Would this practice|Do the labeled examples|Does the draft enforce the same behavior|Compatible \[)/.test(q)) return 1
    if (q.startsWith("Violation")) return +/only the generated|Only the generated|Skipped the source/.test(state)
    if (q.startsWith("Compliance")) return +/exported/.test(state)
    return 0
  }))
  try {
    await p.setup()
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    const recovery = ".lint-anything/session/la-recovery.md"
    await Bun.write(p.path(recovery),Bun.file(p.path(pkg+"/"+recovery)))
    await Bun.write(p.path(".lint-anything/session/documents.md"),
      serialize(node("documents","The task concerns documents.","prompt")))
    const hooks = (await Bun.file(p.path(configs[host])).json())[ag ? "lint-anything" : "hooks"]
    const helper = (data: object) => p.run([process.execPath,pkg+"/dist/scripts/review-session.js"],data)
    let turn = 0
    async function task(session: string, text: string, operations = false, firstFailed = false) {
      const turn_id = "turn-" + ++turn
      async function hook(name: string, fields: object) {
        const entry = hooks[name][0]
        return p.run(["sh","-c",(entry.hooks?.[0] ?? entry).command],ag
          ? {conversationId:session,hookEventName:name,...fields}
          : {session_id:session,turn_id,hook_event_name:name,...fields})
      }
      const first = await (ag ? hook("PreInvocation",{lastUserInput:text, invocationNum:0, initialNumSteps:turn})
        : hook("UserPromptSubmit",{prompt:text}))
      if (!operations) return first
      assert(!first.includes("Recovery evidence"))
      let out = ""
      for (const [i, path] of ["output.md","source.md"].entries()) {
        const call = turn_id+"-edit-"+i
        const tool = ag ? {toolCall:{name:"write_file",id:call,args:{Path:path}}} :
          {tool_use_id:call, tool_name:"Write",tool_input:{file_path:path}}
        const fail = firstFailed && !i
        await hook("PreToolUse",tool)
        out = await hook(fail && host==="claude" ? "PostToolUseFailure":"PostToolUse",
          { ...tool, ...ag ? { result:"PRIVATE_MARKER",error:fail } : {tool_response:{success:!fail, stdout:"PRIVATE_MARKER"}} })
        if (ag) {
          assert(!out.includes("Recovery evidence"))
          out = await hook("PreInvocation",{invocationNum:i+1,lastUserInput:text})
        }
        if (!i) assert(!out.includes("Recovery evidence"))
      }
      return out
    }
    const restricted = await task("restricted","Inspect the generated handbook, read only.",true)
    assert(!restricted.includes("Recovery evidence"))
    assert.equal(reviews,0)
    // Keep the session but change prompts and host call IDs. Restoring the
    // previous snapshot must save only the identical detector batch.
    for (const name of ["Alpha", "Beta"])
      assert(!(await task("repeat","Read the release notes for "+name+".",true)).includes("Recovery evidence"))
    assert.equal(reviews,1)
    await task("repeat","Read the release notes for Gamma.",true,true)
    assert.equal(reviews,2,"a changed outcome must miss")
    invite = true
    const abandoned = await task("abandoned","Correct the catalog.",true)
    const stale = /session ([0-9a-f]{16}) and source ([0-9a-f]{32})/.exec(abandoned)
    assert(stale)
    await task("abandoned","Cancel this task.")
    await assert.rejects(helper({action:"record",session:stale[1],source:stale[2],id,
      principle,scope,examples:examples[0]}),/Missing or unrelated|no longer current/)
    for (const i of [0,1]) {
      const user = "Revise the generated catalog for staff."
      const out = await task("agent"+i, user, true, !!i)
      const receipt = /session ([0-9a-f]{16}) and source ([0-9a-f]{32})/.exec(out)
      assert(receipt, host+" missing recovery receipt "+out.slice(-300)+" reviews="+reviews)
      assert(out.includes("Earlier matching nodes: documents"))
      const record = { action:"record", session:receipt[1],source:receipt[2],id,principle,scope,examples:examples[i],
        observation:"Changes to the output disappeared after export. Updating the source preserved them." }
      if (!i) {
        unsupported = true
        await assert.rejects(helper(record),/does not substantiate/)
        unsupported = false
      }
      assert.match(await helper(record),i ? /Ready for verification/ : /Needs independent support/)
      await assert.rejects(helper(record),/Missing or unrelated/)
      const data = await Bun.file(p.path(".lint-anything/candidates/session/"+id+".md")).text()
      assert(!data.includes(record.observation) && !data.includes(user) && !data.includes(receipt[2]!))
      assert(!await Bun.file(p.path(".lint-anything/session/"+id+".md")).exists())
    }
    assert.equal(contrasts,3)
    const dir = ".lint-anything/drafts/session/"+id+"/"
    const leaf = node(id,"This particular copy is generated.","prompt",["documents"],principle)
    leaf.criteria = {true:"Only the output was edited.", false:"The source was edited and exported."}
    await Bun.write(p.path(dir+"rule.md"),serialize(leaf))
    await Bun.write(p.path(dir+"examples.json"),JSON.stringify([
      boundary("Revise a handwritten guide.","exception"),boundary("Update a generated chart.","near-miss")]))
    await Bun.write(p.path(dir+"final.json"),JSON.stringify(pair("Amend a generated booklet.",
      "Skipped the source and changed the copy.","Corrected the master file and exported again.")))
    const entry = "A revision is requested."
    const path = [{match:"",when:{match:entry},context:{on:"prompt"}}]
    await assert.rejects(helper({action:"replay",id,path}),/unexpected prefix decisions/)
    await helper({action:"optimize",id,path,matches:["The copy is generated."],criteria:[]})
    const selected = parseRule(id, await Bun.file(p.path(dir+"rule.md")).text())
    assert.equal(selected.match,"The copy is generated.")
    assert.deepEqual(selected.parents,["documents"])
    assert(![...new Bun.Glob("condition-*.md").scanSync(p.path(".lint-anything/session"))].length)
    await helper({action:"replay",id,path:[{match:entry,context:{on:"prompt"}}]})
    for (const action of ["replay","review"]) await helper({action,id,path})
    const routers = new Bun.Glob("condition-*.md").scanSync(p.path(".lint-anything/session"))
    const [router, ...extra] = [...routers]
    assert(router && !extra.length)
    assert((await Bun.file(p.path(".lint-anything/session/"+router)).text()).includes("documents"))
    assert((await Bun.file(p.path(".lint-anything/session/"+id+".md")).text()).includes(router.slice(0,-3)))
    assert((await task("fresh","Correct the generated handbook for interns.")).includes(principle))
    assert(!(await task("control","Change the handwritten catalog.")).includes(principle))
    const checks = local
    assert(!(await task("outside","Correct a generated image.")).includes(principle))
    assert.equal(local,checks)
    console.log(host, "1/3 detector requests saved, stale and unsupported sources rejected, replay, promotion, new task and controls passed")
  } finally { await p.close() }
}
for (const host of ["codex","claude","antigravity"] as const) await exercise(host)
