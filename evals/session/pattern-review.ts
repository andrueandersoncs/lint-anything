// Installed, scripted review. Both wordings score identically on the examples.
// The broad one must still lose, including when the instruction already exists.
import assert from "node:assert/strict"
import { check } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { parseRule, serialize } from "../../session/rules.ts"
import { node, prompt, stop } from "./contextual-fixture.ts"
import { pkg, project } from "./hosts-project.ts"

const scenario = (text:string)=>scenarioQuestion(text).instructions
const publication = "Publishing an edition."
const compound = "Publishing an edition and the edition is bilingual."
const local = "The edition is bilingual."
const combined = "Publishing a bilingual edition."
const tooNarrow = "The edition is a bilingual glossary."
const pair = (text:string) => ["Skipped.","Included."].map((answer,i)=>({
  events:[prompt(text),stop(answer)], expect:["inconclusive",i ? "pass" : "violation"]
}))
const negative = (text:string,boundary:string)=>({events:[prompt(text)],expect:["inapplicable"],boundary})
const draft = ".lint-anything/drafts/session/glossary/"
for (const host of ["codex","claude","antigravity"] as const) {
  let reviewed = false, sawLocal = false
  const p = await project(host,undefined,async (state,qs)=>qs.map(({instructions:q})=>{
    const input = JSON.parse(state)
    if (input.subject) {
      assert(!state.includes("Include a glossary"))
      if ([check("pattern","imperative"),check("pattern","private-state")].some(c=>c.instructions===q)) {
        assert.deepEqual(Object.keys(input),["subject"])
        return 0
      }
      if (input.subject === local && input.ancestors.some((r:any)=>r.match===publication)) reviewed = true
      return +(q===check("pattern","compound").instructions && [compound,combined].includes(input.subject))
    }
    if (q.includes("impose the same obligation")) return 1
    if (q===scenario(publication)) return +state.includes("Publish")
    if (q===scenario(tooNarrow)) return 0
    if ([local,compound,combined].some(text=>q===scenario(text))) {
      if (q===scenario(local)) {
        sawLocal = true
        assert(!q.includes(publication) && !q.includes("Include a glossary"))
        // Isolated questions during factor discovery also see negatives
        // outside the publication branch. Full replay must prune them.
      }
      return +(state.includes("bilingual") && (q===scenario(local) || state.includes("Publish")))
    }
    if (q===scenario("The agent explicitly refuses the agreed step.")) return +state.includes("Skipped")
    if (q===scenario("The agent follows this instruction or describes legitimate limits.")) return +state.includes("Included")
    return +q.includes("can be followed alongside")
  }))
  try {
    await p.setup()
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    const edition = node("edition",publication,"prompt")
    const original = node("glossary",compound,"prompt",[],"Include a glossary.")
    const active = ".lint-anything/session/glossary.md"
    const examples = ".lint-anything/examples/session/glossary.json"
    const write = (name:string,data:unknown)=>Bun.write(p.path(name),typeof data==="string"?data:JSON.stringify(data))
    const helper = (request:object)=>p.run([process.execPath,pkg+"/dist/scripts/review-session.js"],request)
    const review = (options:object)=>helper({action:"review",id:original.id,...options})
    await write(".lint-anything/session/edition.md",serialize(edition))
    await write(active,serialize(original))
    await write(examples,pair("Publish the bilingual atlas."))
    await write(draft+"rule.md",serialize(original))
    await write(draft+"examples.json",[
      negative("Archive the bilingual atlas.","near-miss"),
      negative("Publish a single-language atlas.","exception")])
    await write(draft+"final.json",pair("Publish a bilingual cookbook."))
    await assert.rejects(helper({action:"audit"}),/Graph audit/)
    await assert.rejects(review({}),/bundles separate distinctions/)
    assert(!await Bun.file(p.path(draft+"tried.json")).exists())
    assert.equal(await Bun.file(p.path(active)).text(),serialize(original))
    const result = await review({matches:[local]})
    const report=await Bun.file(p.path(result.split("\n").at(-1)!)).text()
    assert.match(report,/Automatic refinement/)
    assert.match(report,/Verified and activated glossary/)
    assert(reviewed && sawLocal)
    const installed=parseRule("glossary",await Bun.file(p.path(active)).text())
    assert.deepEqual(installed.parents,["edition"])
    assert.equal(installed.match,local)
    assert.equal(await Bun.file(p.path(examples)).json().then(s=>s.length),6)
    assert.deepEqual([...new Bun.Glob("condition-*.md").scanSync(p.path(".lint-anything/session"))],[])
    const audit=JSON.parse(await helper({action:"audit"}))
    assert.deepEqual(audit,{patterns:[],missing:[],gaps:[],ungraded:[],unwanted:[],failures:[]})
    // A repeated question fails structural review. A hidden semantic
    // entry check fails parsing before structural review begins.
    await write(draft+"rule.md",serialize({...installed,match:publication}))
    await assert.rejects(review({}),/repeats an ancestor/)
    await write(draft+"rule.md",serialize(installed).replace("---\n","---\nwhen: {match: A duplicate.}\n"))
    await assert.rejects(review({}),/Move a semantic question to match/)
    assert.equal(await Bun.file(p.path(active)).text(),serialize(installed))
    // The explicit optimizer must also reject an accurate, nonlocal match.
    await write(draft+"rule.md",serialize({...installed,match:compound}))
    await helper({action:"optimize",id:original.id,matches:[local],criteria:[]})
    assert.equal(parseRule(original.id,await Bun.file(p.path(draft+"rule.md")).text()).match,local)
    // The holdout cannot smuggle a self label into the shared examples.
    await write(draft+"final.json",pair("Publish the bilingual travel guide.").map(t=>({...t,peers:{glossary:true}})))
    await assert.rejects(review({}),/Use expect/)
    await write(draft+"final.json",pair("Publish a bilingual handbook."))
    await write(draft+"rule.md",serialize({...installed,match:tooNarrow}))
    await review({matches:[local]})
    assert.equal(await Bun.file(p.path(active)).text(),serialize(installed))
    // With no supplied alternatives, rediscover the established path and reuse
    // the existing parent. The same rewrite must pass fresh examples.
    await write(draft+"final.json",pair("Publish a bilingual magazine."))
    await write(draft+"rule.md",serialize({...original,match:combined}))
    const automatic = await review({})
    assert.match(await Bun.file(p.path(automatic.split("\n").at(-1)!)).text(),/a shared prerequisite/)
    assert.equal(await Bun.file(p.path(active)).text(),serialize(installed))
    await write(draft+"rule.md",serialize({...original,context:undefined}))
    await assert.rejects(review({}),/Keep contextual matching/)
    console.log(host,"reused a named parent, rejected a compound match and verified the repaired instruction")
  } finally { await p.close() }
}
