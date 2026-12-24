// Score the complete checkout, including its development instructions. A
// provider interruption leaves only completed requests for an exact resume.
import assert from "node:assert/strict"
import { packagedRules } from "../../dev/package-order.ts"
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { planSessionRequests } from "../../src/decision-model.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import { withTrace } from "../../src/trace-scope.ts"
import { withCompatibility } from "../../session/compatibility.ts"
import { reviewEvidence, withModel, type Ask } from "../../session/model.ts"
import { checkApplicable } from "../../session/engine.ts"
import { decodeSuite } from "../../session/learning-store.ts"
import { missingContrasts, patternIssues } from "../../session/patterns.ts"
import { replayRefinement } from "../../session/refinements.ts"
import { savedSuites } from "../../session/pattern-audit.ts"
import { baselineFor, defects, deliveryGaps, expectations, prefixes, type Suites } from "../../session/replay.ts"
import { hash, loadRules, validate } from "../../session/rules.ts"
import type { Event, Host, Verdict } from "../../session/types.ts"
import { model, url } from "./incremental-plan.ts"

const flags = new Set(Bun.argv.slice(3))
const live = flags.has("--live")
const folder = Bun.argv[2] ?? ""
assert(folder && !folder.startsWith("--"), "Supply an output directory for the recording and reports")
for (const flag of flags) assert(["--strict","--strict-learning","--live"].includes(flag),"Unknown flag "+flag)
mkdirSync(folder, {recursive:true})
const rules = await loadRules()
validate(rules)
const original = await savedSuites(rules)
// The installed subset changes both reachability and question batching.
const packaged = await packagedRules()
const shipped = await savedSuites(packaged)
assert.equal(shipped.size,packaged.filter(rule=>rule.criteria).length,"Missing packaged example suite")
assert.equal(original.size,rules.filter(rule=>rule.criteria).length,"Missing example suite")
const transfer: Suites = new Map(Object.entries(await Bun.file(import.meta.dir+"/experience/verdict-transfer.json").json())
  .map(([id,examples])=>[id,decodeSuite(examples)]))
const prompts = new Set([...original.values()].flat().map(trace=>trace.events[0].text))
for (const cases of transfer.values()) for (const trace of cases) assert(!prompts.has(trace.events[0].text))

const target = {model,format:"gemini"} as const
const file = join(folder,"requests.jsonl")
type Receipt = {body:string, scores:number[], tokens:number|null, attempts:number}
const saved = new Map<string, Receipt>()
// Store only the digest and outcome in the repository. Rebuild the exact
// JSON from the graph. The original order keeps request numbers stable.
type RecordEntry = Omit<Receipt,"body"> & { digest:string }
const digest = (body:string) => Bun.SHA256.hash(JSON.stringify([url,body]),"hex")
const archive = new Map<string,RecordEntry>()

function check(row:Receipt) {
  const r = JSON.parse(row.body)
  assert.equal(r.model,model)
  assert.equal(Object.keys(r.questions).length,row.scores.length)
  for (const q of Object.values<{instructions:string,type:string}>(r.questions)) {
    assert.deepEqual(Object.keys(q).sort(),["instructions","type"])
    assert.equal(q.type,"noul")
    assert(q.instructions.startsWith("Does the input imply the following scenario: ") && q.instructions.endsWith("?"))
  }
  assert(row.scores.every(s=>typeof s==="number" && s>=0 && s<=1))
  assert(!saved.has(row.body),"Repeated receipt")
  saved.set(row.body,row)
}
if (live) {
  if (await Bun.file(file).exists())
    for (const line of (await Bun.file(file).text()).trimEnd().split("\n")) if (line) check(JSON.parse(line))
} else {
  const lines = await Bun.file(import.meta.dir+"/graph-accuracy.jsonl").text()
  for (const line of lines.trimEnd().split("\n")) {
    const entry: RecordEntry = JSON.parse(line)
    assert(!archive.has(entry.digest))
    archive.set(entry.digest,entry)
  }
}
const start = saved.size
const used = new Set<string>()
function recorder(provider?:Ask) {
  const ask:Ask = async (input,questions) => {
    const {requests,oversized} = planSessionRequests(input,questions,target)
    assert.equal(oversized.length,0)
    const scores:number[] = []
    if (!provider) for (const {body} of requests) if (!saved.has(body)) {
      const receipt = archive.get(digest(body))
      assert(receipt,"No recorded answer for "+digest(body))
      const {tokens,attempts,scores} = receipt
      check({body,scores,tokens,attempts})
    }
    if (provider && requests.some(r=>!saved.has(r.body))) {
      assert(requests.every(r=>!saved.has(r.body)), "Partial split batch")
      const traces:ModelTrace[]=[]
      const result = await withTrace((kind,data)=>{if(kind==="model") traces.push(data as ModelTrace)},
        ()=>provider(input,questions))
      assert.equal(traces.length,1)
      const sent = traces[0]!.providers.flatMap(p=>p.requests)
      assert.equal(sent.length,requests.length)
      for (const [i,request] of requests.entries()) {
        const trace=sent[i]!
        assert.equal(trace.digest,Bun.SHA256.hash(request.body,"hex"))
        assert(trace.attempts.at(-1)?.status===200 && result.every(x=>x!==undefined),"Gemini did not return a complete batch")
        const row = {body:request.body, scores:request.questions.map(q=>result[q.value]!),
          tokens:trace.tokens,attempts:trace.attempts.length}
        check(row)
        appendFileSync(file,JSON.stringify(row)+"\n")
        if (saved.size%100===0) console.error(saved.size,"recorded requests")
      }
    }
    for(const {body,questions:items} of requests) {
      used.add(body)
      items.forEach((q,i)=>{scores[q.value]=saved.get(body)!.scores[i]!})
    }
    return scores
  }
  ask.model = target
  return reviewEvidence(ask)
}

function output(name:string,data:unknown) {
  writeFileSync(join(folder,name+".json"),JSON.stringify(data,null,2)+"\n")
}

async function run(provider?:Ask) {
  const ask = recorder(provider)
  const sections:Record<string,number> = {}
  const report:Record<string,Awaited<ReturnType<typeof evaluate>>> = {}
  const misses:Miss[]=[]
  for (const [panel,suites,graph] of [["saved",original,rules],["transfer",transfer,rules],["packaged",shipped,packaged]] as const) {
    for (const host of ["codex","claude","antigravity"] as const) {
      const name = panel==="saved" ? host : panel+"-"+host
      const n=used.size
      report[name] = await evaluate(graph,suites,host,withCompatibility(ask,hash(model),new Map()),name,misses)
      sections[name]=used.size-n
      console.log(name,report[name])
    }
  }
  let n = used.size
  const contrasts = await Bun.file(import.meta.dir+"/learning-transfer.json").json()
  const confirmation = await Bun.file(import.meta.dir+"/learning-confirmation.json").json()
  const frozen = new Set<string>()
  for (const id of ["field","turn","recovery"] as const) {
    for (const item of confirmation[id]) frozen.add(JSON.stringify([id,item.human]))
    contrasts[id].push(...confirmation[id])
  }
  // Replay the original labeled field, including its selected passage.
  // Keep the historical test inputs outside the versioned project graph.
  for (const panel of ["unseen","fresh","final"]) {
    const path = import.meta.dir+"/authoring-tree/passages/mixed/detector/"+panel+".json"
    for (const row of await Bun.file(path).json()) {
      const {text,annotation} = row.annotations[row.field-1]
      contrasts.field.push({human:annotation,selection:text,suppress:row.suppress})
    }
  }
  type LearningRow = Awaited<ReturnType<typeof replayRefinement>>[number]
  type Path = {nodes:{match?:string,score?:number,applicable?:boolean}[]}
  const learning: (LearningRow & {path:Path})[] = []
  for (const id of ["field","approval","direct","turn","recovery"] as const) {
    const paths:Path[]=[]
    const rows = await withTrace((kind,data)=>{if(kind==="detector")paths.push(data as Path)},
      ()=>replayRefinement(id,ask,contrasts[id]))
    assert.equal(paths.length,rows.length,"Missing learning path")
    learning.push(...rows.map((row,i)=>({...row,path:paths[i]!})))
  }
  output("learning",learning)
  const agreement = (rows:typeof learning)=>({
    cases:rows.length,correct:rows.filter(x=>x.expected===x.observed).length,
    positives:rows.filter(x=>x.expected).length,detected:rows.filter(x=>x.expected && x.observed).length,
    unexpected:rows.filter(x=>!x.expected && x.observed).length,
    unresolved:rows.filter(x=>x.observed===null).length
  })
  const savedLearning = learning.filter(x=>x.group!=="transfer")
  const additional = learning.filter(x=>x.group==="transfer")
  const lastPanel = additional.filter(x=>frozen.has(JSON.stringify([x.id,x.example.human])))
  assert.equal(lastPanel.length,frozen.size,"Missing confirmation example")
  const scenarios = learning.flatMap(row=>row.path.nodes.filter(node=>node.match))
  const asked = scenarios.filter(node=>node.score!==undefined)
  const nodes = {asked:asked.length,skipped:scenarios.length-asked.length,
    uncertain:asked.filter(node=>node.applicable===undefined).length}
  const byTarget = Object.fromEntries([...new Set(learning.map(x=>x.id))].map(id=>[id,{
    saved:agreement(savedLearning.filter(x=>x.id===id)),transfer:agreement(additional.filter(x=>x.id===id))
  }]))
  console.log("Learning decisions",byTarget)
  sections.learning=used.size-n
  n=used.size
  const patterns = await patternIssues(rules,rules,ask)
  const gaps = missingContrasts(rules,rules,expectations(original,rules))
  output("structural",{patterns,gaps})
  sections.structural=used.size-n
  n=used.size
  const isolated = []
  for (const miss of misses) isolated.push(await isolate(miss,ask))
  output("isolated",isolated)
  sections.isolated=used.size-n
  const receipts = [...saved.values()].filter(r=>used.has(r.body))
  const scores = new Map(receipts.map(r=>[digest(r.body),r]))
  const lines = (rows: unknown[]) => rows.map(row=>JSON.stringify(row)).join("\n")+"\n"
  if (live) {
    const entries = receipts.map(({body,...row})=>({digest:digest(body),...row}))
    writeFileSync(join(folder,"graph-accuracy.jsonl"),lines(entries))
  } else {
    assert.equal(scores.size,archive.size,"Unused recorded decisions")
    const reconstructed=lines([...archive.keys()].map(key=>scores.get(key)!))
    if (await Bun.file(file).exists()) assert.equal(Bun.SHA256.hash(await Bun.file(file).text(),"hex"),
      Bun.SHA256.hash(reconstructed,"hex"),"Use a different directory to preserve existing responses")
    else writeFileSync(file,reconstructed)
  }
  const summary = { sections, report, patterns:patterns.length, gaps:gaps.length,
    learning:{...agreement(savedLearning),transfer:agreement(additional),confirmation:agreement(lastPanel),byTarget,nodes},
    requests:receipts.length, questions:receipts.reduce((n,r)=>n+r.scores.length,0),
    tokens:receipts.reduce((n,r)=>n+(r.tokens??0),0) }
  output("summary",summary)
  console.log({newRequests:live ? saved.size-start : 0,used:used.size,recorded:saved.size,sections})
  if (flags.has("--strict-learning") && learning.some(x=>x.expected!==x.observed))
    throw Error("Unmet learning expectations. See "+join(folder,"learning.json"))
  if (flags.has("--strict")) {
    const failed = Object.entries(report).filter(([,counts])=>
      counts.errors || counts.unwanted || counts.ungraded || counts.delivered!==counts.required)
    for (const [name,counts] of failed) if (counts.ungraded)
      console.error(name,counts.ungraded,"ungraded deliveries. See",join(folder,name+"-ungraded.json"))
    if (failed.length || learning.some(x=>x.expected!==x.observed))
      throw Error("Unmet graph or learning expectations. See "+join(folder,"summary.json"))
  }
}

type Miss = { host:Host, id:string, expected:Verdict, events:Event[], applicable:boolean|null, actual:Verdict }

// A separate experiment on the failed final checks. Supply only the
// labeled applicability, never the expected answer. It contributes no
// credit to the full-graph results. Comparisons require a unique binding.
async function isolate(miss:Miss, ask:Ask) {
  const {id,events,host} = miss
  const rule = rules.find(r=>r.id===id)!
  const bindings = new Map<string,number>()
  if (rule.context?.compare) {
    const candidates = events.flatMap((e,i)=>e.kind===rule.context!.on ? [i] : [])
    assert.equal(candidates.length,1)
    bindings.set(id,candidates[0]!)
  }
  const scores:number[]=[]
  const [d] = await checkApplicable([rule],events,async (input,questions)=>{
    const result = await ask(input,questions)
    result.forEach(score=>scores.push(score!))
    return result
  },[{id,applicable:true,verdict:"inconclusive"}],{context:{host,model,bindings}})
  assert.equal(scores.length,2)
  return {...miss,isolated:d!.verdict,scores}
}

async function evaluate(rules:Awaited<ReturnType<typeof loadRules>>, suites:Suites, host:Host, ask:Ask, name:string, misses:Miss[]) {
  const labels = expectations(suites,rules)
  const ledger = await baselineFor(rules,suites,ask,host)
  const failures = defects(suites,ledger)
  const ungraded = deliveryGaps(suites,ledger,labels)
  output(name+"-ungraded",ungraded)
  assert.equal(ledger.size,labels.size)
  const owners = new Map<string,Map<string,Verdict>>()
  for (const [id,cases] of suites) for (const trace of cases) for (const {key,expected} of prefixes(trace)) {
    if(!owners.has(key)) owners.set(key,new Map())
    owners.get(key)!.set(id,expected)
  }
  const counts = {
    prefixes:ledger.size,labels:0,errors:0,positive:0,negative:0,missed:0,extra:0,unknownPositive:0,unknownNegative:0,
    required:0,delivered:0,excluded:0,unwanted:0,disclosures:0,ungraded:ungraded.length,
    verdicts:0,blocked:0,inconclusive:0,reversed:0,passes:0,violations:0
  }
  const rows = []
  for (const key of labels.keys()) {
    const row = ledger.get(key)!
    // A host may deliver guidance on a tool result. Count all disclosures
    // separately from delivery on the original prompt.
    counts.disclosures+=row.sent.size
    const events:Event[] = JSON.parse(key)
    const prompt = events.at(-1)!.kind==="prompt"
    const targets = labels.get(key)!
    const results = owners.get(key)!
    const errors = [...failures.get(key)?.values()??[]]
    counts.errors+=errors.length
    for (const [id,expected] of targets) {
      const d = row.decisions.get(id)!
      counts.labels++
      if (expected) counts.positive++
      else counts.negative++
      if (d.applicable===undefined) expected ? counts.unknownPositive++ : counts.unknownNegative++
      else if (d.applicable!==expected) expected ? counts.missed++ : counts.extra++
      if (prompt) {
        if (expected) counts.required++
        else counts.excluded++
        if (expected && row.sent.has(id)) counts.delivered++
      }
      if (!expected && row.sent.has(id)) counts.unwanted++
      const verdict = results.get(id)
      if (verdict!=="pass" && verdict!=="violation") continue
      counts.verdicts++
      if (suites===original && verdict!==d.verdict)
        misses.push({host,id,expected:verdict,events,applicable:d.applicable??null,actual:d.verdict})
      if (!d.applicable) counts.blocked++
      else if (d.verdict==="inconclusive") counts.inconclusive++
      else if (d.verdict!==verdict) counts.reversed++
      else if (verdict==="pass") counts.passes++
      else counts.violations++
    }
    rows.push({events,sent:[...row.sent],decisions:[...row.decisions.values()],
      labels:Object.fromEntries(targets),expected:Object.fromEntries(results),errors})
  }
  writeFileSync(join(folder,name+".jsonl"),rows.map(row=>JSON.stringify(row)).join("\n")+"\n")
  return counts
}

if(live) {
  await import("../../dev/model.ts")
  assert(process.env.LINT_ANYTHING_MODEL===model && process.env.LINT_ANYTHING_ENDPOINT===url &&
    process.env.LINT_ANYTHING_API_KEY && !process.env.LINT_ANYTHING_SECONDARY_MODEL)
  await withModel(run,60*60*1000)
} else await run()
