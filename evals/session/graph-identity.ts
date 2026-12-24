// Local provider only. Intercept the exact Gemini payloads for the real
// review functions before and after renaming every node and reversing the
// rules' loading order. Scripted scores exercise routing, never accuracy.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../src/decision-model.ts"
import { compatible, withCompatibility } from "../../session/compatibility.ts"
import { check } from "../../session/detector.ts"
import { matches } from "../../session/engine.ts"
import { overlaps } from "../../session/discovery.ts"
import { obligationOf, scopeOf } from "../../session/graph-evidence.ts"
import { checkMethod } from "../../session/learning.ts"
import { decodeSuite } from "../../session/learning-store.ts"
import { organization } from "../../session/maintenance.ts"
import type { Ask } from "../../session/model.ts"
import { patternIssues } from "../../session/patterns.ts"
import { placements } from "../../session/placement.ts"
import { practiceScopeOf, relatedPractices, relationship } from "../../session/relationships.ts"
import { equivalent, organize, ScopeMismatch } from "../../session/restructure.ts"
import { loadRules, parseRule, serialize, validate } from "../../session/rules.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import type { Rule } from "../../session/types.ts"
import { comparisonRequest } from "../../timeline/trace-library.ts"
import { compound, prompts } from "./relationships/examples.ts"
import { node, prompt } from "./contextual-fixture.ts"

const model = {model:"gemini-decision-2",format:"gemini"} as const
const dump = Bun.argv.includes("--requests")
const original = await loadRules()
const requests:Record<string,string[]> = {}
function record(name:string,score:(q:Question,i:number)=>number = ()=>.01):Ask {
  return async (state, questions)=>{
    JSON.parse(state)
    const {requests: batches, oversized} = planSessionRequests(state,questions,model)
    assert.equal(oversized.length,0,name)
    assert(batches.length)
    for (const {body} of batches) {
      assert(!body.includes("rename-probe-"),name)
      const payload = JSON.parse(body)
      for (const q of Object.values(payload.questions) as Question[]) {
        assert.deepEqual(Object.keys(q),["type","instructions"])
        assert.match(q.instructions,/^Does the input imply the following scenario: .+\?$/s)
      }
      ;(requests[name]??=[]).push(body)
    }
    return questions.map(score)
  }
}

function rename(rules:Rule[]) {
  const ids = new Map(rules.map(({id},i)=>[id,"rename-probe-"+(rules.length-i).toString().padStart(4,"0")]))
  const ref = (id:string) => ids.get(id)!
  return rules.map(rule=>({...rule,id:ref(rule.id),parents:rule.parents?.map(ref),conflicts:rule.conflicts?.map(ref),
    context:rule.context?.close ? {...rule.context,close:ref(rule.context.close)} : rule.context}))
}

function snapshot() {
  const result = Object.fromEntries(Object.entries(requests).map(([name,items])=>[name,items.sort()]))
  for (const name of Object.keys(requests)) delete requests[name]
  return result
}

async function run(renamed:boolean) {
  // Independent requests can finish in any order. Everything inside each
  // ordered request, including evidence and question order, must be exact.
  const transform = (rules:Rule[])=>renamed ? rename(rules) : rules
  const load = (rules:Rule[])=>renamed ? rules.toReversed() : rules
  const rules = load(transform(original))
  const graph = new Map(rules.map(r=>[r.id,r]))
  const versions = validate(rules)
  const instructions = rules.filter(r=>r.criteria)
  const scopes = instructions.map(r=>JSON.stringify(obligationOf(r,graph))).sort()
  const issues = await patternIssues(rules,rules,record("patterns"))
  const startup = organization(rules,"fixed-session")
  await record("startup")(startup.state,startup.questions)
  assert(Buffer.byteLength(startup.state)<=16_000)
  assert(startup.ids.length<=32)
  const all = record("compatibility",(_,i)=>i%2 ? .01 : .99)
  assert((await compatible(rules,instructions,versions,all)).every(x=>x===.99))

  const fixture = transform([
    node("import","The user requests an import.","prompt"),
    node("explain","The user asks about permission.","prompt"),
    node("consent","The material is an archive.","prompt",["import"],"Explain consent."),
    node("citation","The material is a book.","prompt",["import"],"Cite the book."),
    node("notes","The material is a memo.","prompt",["import"],"Summarize the memo.")
  ])
  const [first,second,a,b,c] = fixture as [Rule,Rule,Rule,Rule,Rule]
  const ordered = load(fixture)
  validate(ordered)
  const peers = load([a,b,c])
  const byId = new Map(ordered.map(r=>[r.id,r]))
  const subjects = peers.map(r=>({id:r.id,principle:r.body,match:practiceScopeOf(r,byId),active:true}))
  // The first sorted body is "Cite the book.". Keep the ambiguous follow-up
  // and verify both the active scope and returned filename remain bound.
  assert.deepEqual(await overlaps("Cite the author.",subjects,record("overlap",(_,i)=>i===0 ? .5 : .01),
    "The publication is a book."),[b.id])
  await relatedPractices("Cite the author.",subjects,record("relationship",(_,i)=>i===0 ? .99 : .01))
  const reviews = new Map<string,number[]>()
  const ask = withCompatibility(record("compatibility-binding", (q,i)=>{
    assert.equal(q.label,(i%2 ? "Conflict" : "Compatible")+" ["+[b,a,c][i>>1]!.id+"]")
    return [.99,.01,.99,.99,.5,.01][i]!
  }),"test",reviews)
  for (let repeat=0; repeat<2; repeat++) {
    const values = await compatible(ordered,peers,validate(ordered),ask)
    assert.deepEqual(peers.map(r=>r===a ? 1-.99 : r===b ? .99 : .5), values)
  }
  assert.equal(requests["compatibility-binding"]!.length,1)
  const review = comparisonRequest([a,b,c].map(r=>({
    family:"session",rule:r.id,instruction:r.body,condition:r.match
  })))
  assert.equal(review.questions.filter(q=>q.label?.startsWith("Equivalent")).length,3)
  await record("library")(review.state,review.questions)
  const uncertain = await patternIssues(ordered,[a],record("private-state",q=>
    q.instructions===check("pattern","private-state").instructions ? .5 : .01))
  assert(uncertain.some(i=>i.id===a.id && i.problem.includes("private state")))
  const positive = prompt("Explain permission for the archive.")
  const suites = new Map([[a.id,decodeSuite([{events:[positive],expect:["inconclusive"]}])]])
  const failures = new Map([[JSON.stringify([positive]),new Map([[a.id,{
    id:a.id,suite:a.id,example:1,step:1,expected:"inconclusive",observed:"inapplicable"
  } as const]])]])
  const alternatives = await placements(ordered,suites,failures,record("placement",q=>
    q.instructions===scenarioQuestion(second.match).instructions ? .99 : .01))
  assert.deepEqual(alternatives[0]?.options,[{id:a.id,match:a.match,parents:[first.id,second.id]}])
  const changed = ordered.map(r=>r===a ? {...r,parents:[first.id,second.id]} : r)
  await equivalent(ordered,changed,[a],new Map(),record("repair",(_,i)=>i===0 ? .99 : .01),failures)
  await assert.rejects(equivalent(ordered,changed,[a],new Map(),record("scope-change",()=>.99)),ScopeMismatch)
  return {scopes,issues:issues.length,requests:snapshot()}
}

// Factoring identical roots cannot create an extra question, grant an
// unmatched instruction, or change the inherited disclosure priority.
const identical:Rule[] = ["title","date"].map(id=>({id,match:"The user requests publication.",evidence:["prompt"],
  body:"Include the "+id+".",criteria:{true:"The "+id+" is missing.",false:"The "+id+" is present."}}))
const grouped = organize(identical,{action:"refactor",id:"publish",children:["title","date"]}).updates
const [router,effect] = grouped as [Rule,Rule,Rule]
validate(grouped)
assert.equal(effect.match,"")
assert.equal(serialize(parseRule(effect.id,serialize(effect))),serialize(effect))
assert.throws(()=>parseRule(effect.id,serialize(effect).replace('match: ""\n','')),/explicitly/)
assert.throws(()=>validate([{...effect,parents:undefined}]))
assert.throws(()=>validate([router,{...effect,evidence:["request"]}]),/same evidence/)
assert.throws(()=>parseRule(effect.id,serialize(effect).replace("match:", "matchWindow: turn\nmatch:")), /Unknown session rule field/)
assert.throws(()=>validate([router,{...effect,context:{on:"prompt"},evidence:undefined}]))
assert.throws(()=>validate([router,{...router,id:"peer"},{...effect,parents:["publish","peer"]}]))
for (const [score,applicable] of [[.01,false],[.5,undefined],[.91,true]] as const) {
  const priorities = new Map<string,number>()
  let checks = 0
  const results = await matches(grouped,[prompt("Publish the report.")],async (state,qs)=>{
    if (JSON.parse(state).instructions) return qs.map((_,i)=>i%2 ? .01 : .99)
    checks++
    assert.deepEqual(qs.map(q=>q.instructions),[scenarioQuestion(router.match).instructions])
    return [score]
  },{priorities})
  assert.equal(checks,1)
  for (const {id} of identical) {
    assert.equal(results.get(id),applicable)
    assert.equal(priorities.get(id),applicable ? score : undefined)
  }
}

// Reassessing one ambiguous answer must keep the other three answers
// bound to their scenarios after the matching engine sorts its questions.
const subject = {
  id:"independent-review", supported:true,
  principle:"Ask an independent reviewer to challenge and verify the project's claims before endorsing them for publication.",
  match:"When preparing to make public claims about measured project results."
}
const relation = await relationship(prompts.expansion,subject,async (_,qs)=>qs.map(q=>{
  if (q.instructions===check("practice-relationship","method").instructions) return .99
  if (q.instructions===check("practice-relationship","expands").instructions) return .5
  if (q.instructions===check("practice-clarify","expands").instructions) return .99
  return .01
}))
assert.equal(relation,"expansion")

// Reuse the compound prompts from the installed hook experiment. The
// second practice obscures scope. Only the intact human message can settle
// an expansion, and the new dataset requirement remains eligible to quote.
for (const separator of [". ","; ","\n"]) {
  for (const [text,score,expected] of [
    [compound.repeat,.01,"duplicate"],
    [compound.expansion,.99,"expansion"],
    [compound.expansion,.5,"uncertain"]
  ] as const) {
    const human = text.replace(". When",separator+"When")
    const yes = [check("comparison","related",0),check("practice-relationship","method"),
      check("practice-relationship","changes"),check("practice-attribution","other")]
    const result = await checkMethod(human,undefined,[subject],async (input,questions)=>{
      assert.equal(JSON.parse(input).human,human)
      return questions.map(q=>yes.some(x=>x.instructions===q.instructions) ? .99 :
        q.instructions===check("practice-attribution","expands").instructions ? score : .01)
    },{multiple:.99})
    assert.equal(result.extract,true)
    assert.deepEqual(result.corroboration,[])
    assert.equal(result.related[0]?.result,expected)
    assert.equal(result.reviews.length,expected==="expansion" ? 1 : 0)
  }
}

const before = await run(false)
const after = await run(true)
assert.deepEqual(before.scopes,after.scopes)
assert.equal(before.issues,after.issues)
for (const [name,items] of Object.entries(before.requests)) {
  assert(items.length>0)
  assert.deepEqual(after.requests[name],items,name)
}
assert.deepEqual(Object.keys(after.requests).sort(),Object.keys(before.requests).sort())
// Negative controls. A parent change must remain visible, and a shared
// ancestor and a return to it must use a single, unambiguous position.
const tree = [
  node("root","A project exists.","prompt",[],"",true),
  node("left","The user requests a review.","prompt",["root"],"",true),
  node("right","The user requests a correction.","prompt",["root"],"",true),
  node("leaf","The user agrees.","prompt",["left","right"],"Proceed.",false,"root")
]
validate(tree)
const graph = new Map(tree.map(r=>[r.id,r]))
const leaf = tree[3]!
const scope = scopeOf(leaf,graph)
assert.deepEqual(scope.node.anyParent,[1,2])
assert.equal(scope.node.close,3)
assert.deepEqual(scope.ancestors.map(item=>item.anyParent),[[3],[3],[]])
assert.notDeepEqual(scopeOf({...leaf,parents:["left"]},graph),scope)
if (dump) for (const batches of Object.values(before.requests)) for (const body of batches) console.log(body)
else console.log({nodes:original.length,instructions:before.scopes.length,
  identicalBodies:Object.fromEntries(Object.entries(before.requests).map(([name,items])=>[name,items.length]))})
