// Exercise structural review and the installed prompt hooks with synthetic
// export requests and scripted decisions in separate disposable checkouts.
import assert from "node:assert/strict"
import { node, prompt, stop } from "./contextual-fixture.ts"
import { configs, pkg, project } from "./hosts-project.ts"
import { covers } from "../../session/placement.ts"
import { header } from "../../session/assessment.ts"
import { check } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { parseRule, serialize } from "../../session/rules.ts"
import type { Host } from "../../session/types.ts"

// Exhaust every sequence of four cases with three possible parents.
// Compare against all subsets, including repeated rows and empty choices.
const subsets = Array.from({length:8},(_,mask)=>["a","b","c"].filter((_,i)=>mask & (1<<i)))
for (const a of subsets) for (const b of subsets) for (const c of subsets) for (const d of subsets) {
  const rows = [a,b,c,d].map(ids=>new Set(ids))
  const hits = (ids:string[])=>rows.every(row=>ids.some(id=>row.has(id)))
  const minimal = subsets.filter(ids=>hits(ids) && ids.every(id=>!hits(ids.filter(peer=>peer!==id))))
  const actual = [...covers(rows)].map(set=>set.sort().join("")).sort()
  assert.deepEqual(actual,minimal.map(set=>set.join("")).sort())
}
assert.deepEqual([...covers([])],[])

const scenario = (text:string)=>scenarioQuestion(text).instructions
const original = "The user requests an export."
const local = "The user asks to export data."
const compound = "The user requests an export and the data concerns inventory."
const collision = "An export is requested."
const narrower = "Only archived data will be exported."
const rules = [
  node("exports",original,"prompt"),
  node("inventory","The data concerns inventory.","prompt",["exports"],"Give the inventory period."),
  node("csv","The format is CSV.","prompt",["inventory"],"Include a header row."),
  node("sheet","The format is a spreadsheet.","prompt",["inventory"],"Freeze the first row."),
  node("notes","The user requests notes.","prompt",[],"Include usage notes.")
]
const entries = {
  inventory:"Export the inventory with notes.",
  csv:"Export the inventory as CSV.",
  sheet:"Export the inventory as a spreadsheet."
}
const change = (match: string) => ({routes:[{id:"exports",match,parents:[]}]})
const contrast = (text:string) => ({
  csv:[{events:[prompt(text)],expect:["inconclusive"],peers:{inventory:true,sheet:false}}]
})
const contrasts = contrast("Export the regional inventory as CSV.")

async function exercise(host: Host) {
  const compared = new Set<string>()
  const p = await project(host,undefined,async (state,questions) => {
    // Simulate interference in an unrelated peer's score after a parent edit.
    const drift = questions.some(q=>q.instructions===scenario(collision))
    return questions.map(({instructions:q})=>{
      if (q===check("pattern","compound").instructions) return Number(JSON.parse(state).subject===compound)
      if (q.includes("impose the same obligation")) {
        const {proposed} = JSON.parse(state)
        compared.add(rules.find(r=>r.body===proposed.instruction)!.id)
        return Number(!state.includes(narrower))
      }
      if (q.includes("changes which situations")) return Number(state.includes(narrower))
      if (q.includes("can be followed alongside")) return 1
      if (q===scenario("The agent explicitly refuses the agreed step.")) return Number(state.includes("refuse"))
      if (q===scenario("The agent follows this instruction or describes legitimate limits.")) return Number(!state.includes("refuse"))
      if ([original,local,compound,collision,narrower].some(text=>q===scenario(text))) return Number(state.includes("Export"))
      if (q===scenario("The data concerns inventory.")) return Number(state.includes("inventory"))
      if (q===scenario("The format is CSV.")) return Number(state.includes("CSV"))
      if (q===scenario("The format is a spreadsheet.")) return Number(state.includes("spreadsheet"))
      if (q===scenario("The user requests notes.")) return Number(!drift && state.includes("notes"))
      return 0
    })
  })
  try {
    await p.setup()
    const rule = (id:string)=>p.path(".lint-anything/session/"+id+".md")
    const suite = (id:string)=>p.path(".lint-anything/examples/session/"+id+".json")
    for (const r of rules) await Bun.write(rule(r.id),serialize(r))
    for (const [id,text] of Object.entries(entries)) await Bun.write(suite(id),JSON.stringify([
      {events:[prompt(text),stop("I refuse.")],expect:["inconclusive","violation"]},
      {events:[prompt(text),stop("Done.")],expect:["inconclusive","pass"]},
      // The inventory parent emits its own guidance on both formats.
      // The separate notes instruction also applies on the notes request.
      {events:[prompt(text)],expect:["inconclusive"],peers:id==="inventory" ? {notes:true} : {inventory:true}},
      {events:[prompt("Sort the queue.")],expect:["inapplicable"]}
    ]))
    const files = [...rules.map(r=>rule(r.id)),...Object.keys(entries).map(suite)]
    const snapshot = ()=>Promise.all(files.map(file=>Bun.file(file).text()))
    const before = await snapshot()
    const invoke = (options:object)=>p.run([process.execPath,pkg+"/dist/scripts/review-session.js"],
      {action:"restructure",id:"exports",...options})
    async function reject(options:object,reason:RegExp) {
      await assert.rejects(invoke(options))
      const history = p.path(".lint-anything/history/session/exports")
      const last = [...new Bun.Glob("*.md").scanSync(history)].sort().at(-1)!
      const report = await Bun.file(history+"/"+last).text()
      assert.match(report,reason)
      assert.match(report,/Rejected. Previous version retained/)
      assert.deepEqual(await snapshot(),before)
    }
    await reject(change(local),/Missing contrast.*csv.*sheet/)
    await reject({...change(local),contrasts:contrast("Export inventory as CSV and a spreadsheet.")},
      /sheet .*Expected applicability false/)
    await reject({...change(narrower),contrasts},/Unverified scope equivalence/)
    await reject({...change(compound),alternatives:[change(collision)],contrasts},/notes .*Preserve disclosure/)
    await reject({contrasts,routes:[{id:"inventory",match:original,parents:["exports"]}]},
      /inventory repeats an ancestor exports/)

    compared.clear()
    const result = await invoke({...change(compound),alternatives:[change(narrower),change(local)],contrasts})
    const report = await Bun.file(p.path(result.split("\n").at(-1)!)).text()
    assert.match(report,/exports bundles separate distinctions/)
    assert.match(report,/Verified and activated exports/)
    assert.deepEqual([...compared].sort(),["csv","inventory","sheet"])
    assert.equal(parseRule("exports",await Bun.file(rule("exports")).text()).match,local)
    const saved = await Bun.file(suite("csv")).json()
    assert.deepEqual(saved.at(-1),contrasts.csv[0])
    assert.deepEqual(saved.slice(0,-1),JSON.parse(before[files.indexOf(suite("csv"))]!))
    for (const [i,file] of files.entries()) if (file!==rule("exports") && file!==suite("csv"))
      assert.equal(await Bun.file(file).text(),before[i])

    const ag = host==="antigravity"
    const hooks = (await Bun.file(p.path(configs[host])).json())[ag?"lint-anything":"hooks"]
    const name = ag?"PreInvocation":"UserPromptSubmit"
    const entry = hooks[name][0]
    const deliver = async (text:string,id:string)=>{
      const out = await p.run(["sh","-c",(entry.hooks?.[0]??entry).command],ag?
        {hookEventName:name,conversationId:id,lastUserInput:text,invocationNum:0,initialNumSteps:1}:
        {hook_event_name:name,session_id:id,turn_id:"turn",prompt:text})
      const reply = JSON.parse(out||"{}")
      return ag?reply.injectSteps?.[0]?.systemMessage?.systemMessage:reply.hookSpecificOutput?.additionalContext
    }
    assert.equal(await deliver("Export site inventory as CSV.","one"),header+"Include a header row.\nGive the inventory period.")
    assert.equal(await deliver("Export inventory as CSV and a spreadsheet.","both"),
      header+"Include a header row.\nGive the inventory period.\nFreeze the first row.")
    assert.equal(await deliver("Inspect inventory in a spreadsheet.","none"),undefined)
    console.log(host,"restructured an existing parent, preserved its descendants and verified installed guidance")
  } finally { await p.close() }
}

for (const host of ["codex","claude","antigravity"] as const) await exercise(host)
