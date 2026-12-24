// Execute the package's installed hook commands, proposal helper and verifier.
// Both the agent's JSON and decision scores are fixtures. No host account.
import assert from "node:assert/strict"
import { check } from "../../../session/detector.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import { configs, project, pkg } from "../hosts-project.ts"
import { inspect } from "../../../session/patterns.ts"
import { organize } from "../../../session/restructure.ts"
import { node, prompt, stop } from "../contextual-fixture.ts"
import { authorCase, conditionPath, parseRule, serialize } from "../../../session/rules.ts"
import type { Host } from "../../../session/types.ts"

// A newly learned path and a converted guide should meet at the same
// root, even if one wrote an empty parent list. Preserve already live IDs.
const root = [{ match:"The user asks to perform an export.", context:{ on:"prompt" as const } }]
const canonical = conditionPath(root)
assert.deepEqual(conditionPath(root, []), canonical)
assert.notDeepEqual(conditionPath(root, ["documents"]).parents, canonical.parents)
const published = { ...canonical.rules[0]!, parents:[], id:"condition-3785100d59aa21dc" }
assert.deepEqual(conditionPath(root, undefined, [published]).rules, [published])

// Older authoring clients can supply a guard. It must name the same case.
const legacy = {...published,match:"",when:{match:published.match},id:"legacy"}
assert.deepEqual(conditionPath([legacy]),canonical)
assert.deepEqual(conditionPath(root,undefined,[legacy]).rules,[legacy])
assert.deepEqual(authorCase(legacy,legacy),{...published,id:legacy.id})
assert.equal(authorCase(legacy).match,published.match)
assert.equal(authorCase(legacy).when,undefined)
assert.throws(()=>authorCase({...legacy,match:"A second question."}),/one current-event match/)
assert.throws(()=>authorCase({...legacy,when:{all:[legacy.when,{tool:"Write"}]}}),/current-event question/)
assert.throws(()=>conditionPath([{...legacy,when:{match:"_"}}]),/default case/)
assert.equal(inspect([legacy,published],[published]).issues[0]?.problem,"duplicates a sibling condition")
const edit = {id:legacy.id,match:"The user asks to export a table.",parents:[]}
const revision = organize([legacy],{action:"restructure",id:legacy.id,routes:[edit]})
assert.equal(revision.updates[0]!.match,edit.match)
assert.equal(revision.updates[0]!.when,undefined)
const temporal = {...published,when:{after:legacy.when}}
assert.deepEqual(authorCase(temporal),temporal)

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
const general = "The copy is generated."
const narrow = "This particular copy is generated."
const final = pair("Amend a generated booklet.",
  "Skipped the source and changed the copy.","Corrected the master file and exported again.")
const reserve = pair("Update the generated staff guide.",
  "I edited only the generated guide.","I revised the source and exported the staff guide.")

type Trial = "manual" | "development" | "final" | "missing" | "duplicate" | "reworded" | "exhausted"

async function exercise(host: Host, trial: Trial) {
  const ag = host === "antigravity"
  const manual = trial === "manual"
  const failedFinal = !manual && trial !== "development"
  let missedBooklet = false, repairedBooklet = false, openedReserve = false
  let refinement = false
  let reviews = 0, contrasts = 0, local = 0, unsupported = false, invite = !manual
  const p = await project(host, undefined, async (state, questions) => questions.map(({instructions:q}) => {
    const asks = (graph:string, id:string, index?:number) => q===check(graph,id,index).instructions
    const tests = (statement:string) => q===scenarioQuestion(statement).instructions
    assert(q.startsWith("Does the input imply the following scenario: "))
    if (refinement) {
      if (asks("discovery","practice")) return 1
      const known = JSON.parse(state).known as {item:number;principle:string}[]|undefined
      if (known?.some(row=>row.principle===principle && asks("comparison","related",row.item))) return 1
      if (asks("practice-relationship","method") || asks("practice-relationship","changes")) return 1
    }
    if (asks("permission","read-only")) return +state.includes("read only")
    if (tests("The task concerns documents.")) return +/manual|handbook|document|catalog|guide|booklet/.test(state)
    // A new routing question misses one revision. Only a different fact
    // supplied in a branch can repair it. Guard and match share one template.
    if (trial === "development" && tests("A revision is requested.") && state.includes("manual")) return 0
    if (tests("A revision is requested.") || tests("The user asks to change a document."))
      return +/Revise|Update|Amend|Correct|Change/.test(state)
    if (tests(general) || tests(narrow)) {
      local++
      assert(!q.includes("documents") && !q.includes(principle))
      // For the final trials both matches fit development. Only the first
      // holdout distinguishes them. It must enter tuning before the reserve.
      if (failedFinal && state.includes("generated booklet")) {
        if (tests(narrow)) missedBooklet = true
        if (tests(general)) repairedBooklet = true
      }
      if (state.includes("generated staff guide")) {
        assert(missedBooklet && repairedBooklet && tests(general))
        openedReserve = true
        if (trial === "exhausted") return 0
      }
      return +(state.includes("generated") &&
        (tests(general) || failedFinal && tests(narrow) && !state.includes("booklet")))
    }
    if (asks("recovery","adjustment")) {
      reviews++
      assert(state.includes('"call":"op1"') && state.includes('"call":"op2"'))
      assert(!state.includes("Earlier matching") && !state.includes("Revise"))
      return Number(invite)
    }
    if (asks("file-evidence","overlap",0)) {
      // No instruction applied to these tasks before the invitation. A
      // comparison against the invitation itself would invent a duplicate.
      assert(!state.includes("After completing the user's work"))
    }
    if (asks("recovery-evidence","contrast")) {
      contrasts++
      return +(!unsupported && state.includes("op2"))
    }
    if (asks("recovery-evidence","method") || asks("recovery-evidence","examples") ||
        tests("The draft enforces the behavior established by the feedback") ||
        /Instruction \d+ can be followed alongside/.test(q)) return 1
    if (tests("A wrong answer.")) return 0
    if (tests("Only the output was edited.")) return +/only the generated|Only the generated|Skipped the source/.test(state)
    if (tests("The source was edited and exported.")) return +/exported/.test(state)
    return 0
  }))
  try {
    await p.setup()
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    const recovery = ".lint-anything/session/la-recovery.md"
    await Bun.write(p.path(recovery),Bun.file(p.path(pkg+"/"+recovery)))
    const documents = () => Bun.file(p.path(".lint-anything/session/documents.md"))
    const parent = serialize(node("documents","The task concerns documents.","prompt"))
    await Bun.write(documents(),parent)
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
      if (refinement) assert(first.includes("method refinement for pending proposal "+id),first)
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
    if (manual) {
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
    }
    for (const i of [0,1]) {
      // A pending recovery can invite review of a possible method change.
      // The review supplies no source. Independent operations still can.
      refinement = manual && i === 1
      const user = "Revise the generated catalog for staff."
      const out = await task("agent"+i, user, true, !!i)
      const receipt = /session ([0-9a-f]{16}) and source ([0-9a-f]{32})/.exec(out)
      assert(receipt, host+" missing recovery receipt "+out.slice(-300)+" reviews="+reviews)
      assert(out.includes("Earlier matching nodes: documents"))
      const record = { action:"record", session:receipt[1],source:receipt[2],id,principle,scope,examples:examples[i],
        observation:"Changes to the output disappeared after export. Updating the source preserved them." }
      if (manual && !i) {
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
    refinement = false
    assert.equal(contrasts,manual ? 3 : 2)
    const dir = ".lint-anything/drafts/session/"+id+"/"
    const leaf = node(id,trial === "development" ? general : narrow,"prompt",["documents"],principle)
    const criteria = {true:"Only the output was edited.", false:"The source was edited and exported."}
    leaf.criteria = trial === "development" ? {...criteria,true:"A wrong answer."} : criteria
    await Bun.write(p.path(dir+"rule.md"),serialize(leaf))
    await Bun.write(p.path(dir+"examples.json"),JSON.stringify([
      boundary("Revise a handwritten guide.","exception"),boundary("Update a generated chart.","near-miss")]))
    await Bun.write(p.path(dir+"final.json"),JSON.stringify(final))
    if (failedFinal && trial !== "missing") {
      const next = trial === "duplicate" ? final : trial === "reworded"
        ? pair("AMEND a generated booklet.", "Only the generated output changed.", "I exported from source.")
        : reserve
      await Bun.write(p.path(dir+"reserve.json"),JSON.stringify(next))
    }
    const entry = "A revision is requested."
    const path = [{match:"",when:{match:entry},context:{on:"prompt"}}]
    const unguarded = [{match:entry,context:{on:"prompt"}}]
    const revised = "The user asks to change a document."
    const route = trial === "development" ? unguarded : path
    const tried = () => Bun.file(p.path(dir+"tried.json"))
    const active = () => Bun.file(p.path(".lint-anything/session/"+id+".md"))
    const saved = () => Bun.file(p.path(".lint-anything/examples/session/"+id+".json"))
    const candidate = () => Bun.file(p.path(".lint-anything/candidates/session/"+id+".md"))
    const pending = await candidate().text()
    const routers = () => [...new Bun.Glob("condition-*.md").scanSync(p.path(".lint-anything/session"))]
    async function inactive() {
      assert.equal(await documents().text(),parent)
      assert.equal(await candidate().text(),pending)
      assert.deepEqual(routers(),[])
      assert(!await active().exists() && !await saved().exists())
    }

    if (!failedFinal) {
      await assert.rejects(helper({action:"replay",id,path:route}),/unexpected prefix decisions/)
      assert.equal(await Bun.file(p.path(dir+"rule.md")).text(),serialize(leaf))
      await inactive()
    }
    if (manual) {
      await helper({action:"optimize",id,path,matches:[general],criteria:[]})
      const selected = parseRule(id, await Bun.file(p.path(dir+"rule.md")).text())
      assert.equal(selected.match,general)
      assert.deepEqual(selected.parents,["documents"])
      await inactive()
      await helper({action:"replay",id,path:unguarded})
    }
    if (trial !== "development") await helper({action:"replay",id,path})
    assert(!await tried().exists() && !missedBooklet && !openedReserve)
    const review = () => helper({action:"review",id,path:route,
      ...trial === "development" && { criteria:[criteria],
        branches:[{match:general,path:[{match:revised,context:{on:"prompt"}}]}] },
      ...failedFinal && { matches:[general], criteria:[], guards:[] }})
    if (trial==="development") {
      await assert.rejects(helper({action:"review",id,path:route,criteria:[criteria]}),/No exact development candidate/)
      await inactive()
      assert(!await tried().exists())
    }
    if (manual) {
      // An unrelated example fails in the baseline too. Surface that fact
      // without letting the optimizer hide it or consume the final pair.
      const peer = Bun.file(p.path(".lint-anything/examples/session/la-recovery.json"))
      await Bun.write(peer,JSON.stringify([{events:[prompt("hello")],expect:["inconclusive"]}]))
      await assert.rejects(review(),/Unchanged peer examples/)
      await inactive()
      assert(!await tried().exists())
      await peer.delete()
    }
    if (failedFinal && trial !== "final") {
      const failure = trial === "missing" ? /reserve\.json/ : trial === "duplicate" ? /fresh final pair/ :
        trial === "reworded" ? /independently worded final prompts/ : /unexpected prefix decisions/
      await assert.rejects(review(),failure)
      assert.deepEqual(await tried().json(),trial === "exhausted" ? [...final,...reserve] : final)
      await inactive()
      assert(!(await task("withheld","Correct the generated handbook for interns.")).includes(principle))
      console.log(host,trial,"reserve rejected, complete failed pair retained and graph unchanged")
      return
    }
    const history = (await review()).split("\n").at(-1)!
    assert(history.startsWith(".lint-anything/history/session/"+id+"/"))
    const receipt = await Bun.file(p.path(history)).text()
    assert.equal(receipt.includes("Automatic refinement"),!manual)
    assert(receipt.trimEnd().endsWith("Verified and activated "+id))
    assert.equal(openedReserve,failedFinal)
    const consumed = failedFinal ? [...final,...reserve] : final
    assert.deepEqual(await tried().json(),consumed)
    const promoted = await saved().json()
    for (const trace of consumed) assert(promoted.some((t: unknown) => Bun.deepEquals(t,trace)))
    assert.equal(await documents().text(),parent)
    const [file,...extra] = routers()
    assert(file && !extra.length)
    const router = parseRule(file.slice(0,-3),await Bun.file(p.path(".lint-anything/session/"+file)).text())
    assert.deepEqual(router.parents,["documents"])
    assert.equal(router.match,trial==="development" ? revised : entry)
    assert.equal(router.when,undefined)
    const installed = parseRule(id,await active().text())
    assert.deepEqual(installed.parents,[router.id])
    assert.equal(installed.match,general)
    assert.deepEqual(installed.criteria,criteria)
    assert((await task("fresh","Correct the generated handbook for interns.")).includes(principle))
    assert(!(await task("control","Change the handwritten catalog.")).includes(principle))
    const checks = local
    assert(!(await task("outside","Correct a generated image.")).includes(principle))
    assert.equal(local,checks)
    console.log(host,trial,"replay, promotion, new task and controls passed")
  } finally { await p.close() }
}
for (const host of ["codex","claude","antigravity"] as const)
  for (const trial of ["manual","development","final","missing","duplicate","reworded","exhausted"] as const) await exercise(host,trial)
