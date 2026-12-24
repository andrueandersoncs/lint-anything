// Two independent defects, one activation. Check the installed helpers and
// the same cache, scope checks, and disclosure comparisons as live review.
import assert from "node:assert/strict"
import { scenarioQuestion } from "../../session/scenario.ts"
import { localInput } from "../../session/context.ts"
import { decodeSuite } from "../../session/learning-store.ts"
import type { Ask } from "../../session/model.ts"
import { factorPaths, proposedRoutes } from "../../session/placement.ts"
import { Mismatch, quietReport, repairComparison, repairControl, replay } from "../../session/replay.ts"
import { parseRule, serialize } from "../../session/rules.ts"
import { node, prompt, stop } from "./contextual-fixture.ts"
import { pkg, project } from "./hosts-project.ts"

const input = (event:object) => localInput(
  decodeSuite([{events:[event],expect:["pass"]}])[0]!.events[0])
assert.equal(input({kind:"prompt",text:"Test",signals:["source"]}),input({signals:["source"],text:"Test",kind:"prompt"}))
assert.throws(()=>input({kind:"prompt",text:"Test",unrecognized:true}))

// An exact decision on a prompt is insufficient if higher-priority
// instructions would displace the newly applicable guidance.
const scenario = (value:string)=>scenarioQuestion(value).instructions
const peers = Array.from({length:8},(_,i)=>node("peer-"+i,"Always.","prompt",[],"x".repeat(2000)))
const prior = node("required","Closed.","prompt",[],"Show this before the action.")
const after = {...prior,match:"Open."}
const full: Ask = async (_,qs)=>qs.map(q=>q.instructions===scenario("Closed.") || q.instructions.includes("contradicts another instruction") ? .01 : q.instructions===scenario("Open.") ? .9 : .99)
const cases = new Map([[prior.id,decodeSuite([{events:[prompt("Act.")],expect:["inconclusive"]}])]])
const baseline = await repairControl([...peers,prior],cases,full,quietReport())
await assert.rejects(replay([...peers,after],cases,full,quietReport(),"Draft",repairComparison(baseline,[prior])),
  (e:unknown)=>e instanceof Mismatch && e.counts.timing===1)

// The first two edges can be legal independently and cyclic together.
const a=node("a","First.","prompt",["x"]), b=node("b","Second.","prompt",["y"])
const parents=[node("x","Top.","prompt"),node("y","Other.","prompt"),a,b]
const changes=(r:typeof a,other:typeof b)=>({id:r.id,parents:r.parents!,blocked:1,excess:0,
  options:[other.id,...other.parents!].map(id=>({id:r.id,match:r.match,parents:[...r.parents!,id]}))})
assert.equal([...proposedRoutes([changes(a,b),changes(b,a)],parents)].length,3)

// Three independent conditions in a single sentence. Each near miss
// changes only one fact. The caller provides no hierarchy or split point.
const facts = ["Publish","bilingual","atlas"]
const subject = node("index","Include an index with every published bilingual atlas.","prompt",[],"Include an index.")
const samples=decodeSuite([facts,...facts.map(f=>facts.filter(t=>t!==f))].map((items,i)=>({
  events:[prompt(items.join(" "))],expect:[i ? "inapplicable" : "inconclusive"]
})))
const factors = await factorPaths([],subject,new Map([[subject.id,samples]]),facts,
  async (state,questions)=>questions.map(q=>+facts.some(f=>q.instructions===scenario(f) && state.includes(f))))
assert.equal(factors.length,1)
assert.deepEqual(new Set([factors[0]!.match,...factors[0]!.path!.map(t=>t.match)]),new Set(facts))

const pair = (text:string) => ["Skipped.","Included."].map((answer,i)=>({
  events:[prompt(text),stop(answer)],expect:["inconclusive",i ? "pass" : "violation"]
}))
const books = (text:string,extra="")=>pair(text).map((t,i)=>i ? {...t,events:[t.events[0],stop("Included the "+extra+"book.")]} : t)
const negative = {events:[prompt("Read a novel.")],expect:["inapplicable"]}
const criterion = {true:"Skipped a citation.",false:"Included a citation."}
const robust = {true:criterion.true,false:"Included all necessary citations."}
for (const host of ["codex","claude","antigravity"] as const) {
  const p = await project(host,undefined,async (state,qs)=>qs.map(({instructions:q})=>{
    if (q===scenario("Importing records.")) return +state.includes("Import")
    if (q===scenario("A permission question.")) return +state.includes("permission")
    if (q===scenario("The material is an archive.")) return +state.includes("archive")
    if (q===scenario("Publishing a book.")) return +state.includes("Publish")
    if ([criterion.true,"Omitted.","The agent explicitly refuses the agreed step."].some(s=>q===scenario(s)))
      return +state.includes("Skipped")
    if ([robust.false,criterion.false,"The agent follows this instruction or describes legitimate limits."].some(s=>q===scenario(s)))
      return +(state.includes("Included") && (!state.includes("book") || q===scenario(robust.false) ||
        q===scenario(criterion.false) && !state.includes("broken")))
    return +(q.includes("impose the same obligation") || q.includes("fixes the cases") || q.includes("can be followed alongside"))
  }))
  try {
    await p.setup()
    const rule = (id:string)=>".lint-anything/session/"+id+".md"
    const examples = (id:string)=>".lint-anything/examples/session/"+id+".json"
    const draft = (id:string)=>".lint-anything/drafts/session/"+id+"/"
    const file = (name:string)=>Bun.file(p.path(name))
    const write = (name:string,data:unknown)=>Bun.write(file(name),typeof data==="string"?data:JSON.stringify(data))
    const helper = (request:object)=>p.run([process.execPath,pkg+"/dist/scripts/review-session.js"],request)
    await file(rule("ready")).delete()
    const consent = node("consent","The material is an archive.","prompt",["import"],"Explain consent.")
    const cite = node("cite","Publishing a book.","prompt",[],"Cite the sources.")
    for (const r of [node("import","Importing records.","prompt"),node("permission","A permission question.","prompt"),consent,cite])
      await write(rule(r.id),serialize(r))
    await write(examples("consent"),[...pair("Import an archive."),...pair("Explain permission for an archive."),negative])
    await write(examples("cite"),[...books("Publish a book."),negative])
    const check = {action:"repair",id:"consent"}
    await assert.rejects(helper({action:"audit"}),/Graph audit/)
    await assert.rejects(helper(check),/No coordinated repair/)
    assert.equal(await file(rule("consent")).text(),serialize(consent))
    const coordinated = {...check,verdicts:{cite:[{true:"Omitted.",false:"Wrong criterion."},criterion,robust]}}
    await write(draft("consent")+"final.json",pair("Check permission for a new archive."))
    await write(draft("cite")+"final.json",books("Publish a different book.","broken "))
    const contradictory = pair("Check permission for a new archive.")
    const prefix = contradictory[0]!
    await write(draft("consent")+"final.json",[...contradictory,{
      events:[...prefix.events,stop("Included.")],expect:["inconclusive","pass","pass"]}])
    await assert.rejects(helper(coordinated),/Conflicting verdict/)
    assert(!await file(draft("consent")+"tried.json").exists())
    await write(draft("consent")+"final.json",contradictory)
    await assert.rejects(helper(coordinated),/Fresh graph verification failed/)
    for (const r of [consent,cite]) {
      assert.equal(await file(rule(r.id)).text(),serialize(r))
      assert.equal((await file(draft(r.id)+"tried.json").json()).length,2)
    }
    // The next draft must pass the earlier holdout before opening a new pair.
    await assert.rejects(helper(coordinated),/fresh final pair|independently worded/)
    await write(draft("consent")+"final.json",pair("Does copying this archive require permission?"))
    await write(draft("cite")+"final.json",books("Publish the next book.","new "))
    const history = await helper(coordinated)
    assert.match(await file(history.split("\n").at(-1)!).text(),/Placement alternatives/)
    assert.deepEqual(parseRule("cite",await file(rule("cite")).text()).criteria,robust)
    assert.deepEqual(parseRule("consent",await file(rule("consent")).text()).parents,["import","permission"])
    assert.equal((await file(examples("cite")).json()).length,7)
    assert.deepEqual(JSON.parse(await helper({action:"audit"})).failures,[])
    console.log(host,"discovered a second path, protected a failed final pair and repaired two instructions together")
  } finally { await p.close() }
}
