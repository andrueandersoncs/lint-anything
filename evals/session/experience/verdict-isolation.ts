// Synthetic events and frozen rule text only. The live opt-in sends the same
// bodies as the recording. No repository or session data is read at runtime.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../../src/decision-model.ts"
import { checkApplicable } from "../../../session/engine.ts"
import { withModel, type Ask } from "../../../session/model.ts"
import type { Decision, Event, Rule, Verdict } from "../../../session/types.ts"
import { model, url } from "../incremental-plan.ts"

type Reading = {digest:string; tokens:number; scores:number[]}
type Definition = Pick<Rule,"body"|"context"|"checkEvidence"|"enforce"> & {
  prior:Question["criteria"]; revised?:Question["criteria"]
}
type Case = {
  id:string; source:string; ids:string[]; expected:Verdict; event:Event
  prior:Reading; revised:Reading
}
type Input = {state:string; questions:readonly Question[]}
const data: {defs:Record<string,Definition>; cases:Case[]; experiments:Record<string,Reading>} =
  await Bun.file(import.meta.dir+"/verdict-isolation.json").json()

async function replay(live?:Ask) {
  const results = new Map<string,{labels:number; priorErrors:number; revisedErrors:number}>()
  const captures = new Map<string,Input>()
  const seen = new Map<string,number[]>()
  const measured = new Set<string>()
  let requests = 0
  async function measure(label:string, {state,questions}:Input, record:Reading, repeat=false) {
    const plan = planSessionRequests(state,questions,{model,format:"gemini"})
    assert.equal(plan.oversized.length,0)
    assert.equal(plan.requests.length,1)
    const body = plan.requests[0]!.body
    const digest = new Bun.CryptoHasher("sha256").update(body).digest("hex")
    assert.equal(digest,record.digest,label+" changed request")
    let scores = repeat ? undefined : seen.get(digest)
    if (!scores) {
      const answer = live ? await live(state,questions) : record.scores
      assert.equal(answer.length,questions.length)
      assert(answer.every((x):x is number=>typeof x==="number" && x>=0 && x<=1))
      scores = answer
      seen.set(digest,scores)
      requests++
    }
    if (!live) assert.deepEqual(scores,record.scores)
    if (Bun.argv.includes("--requests")) console.log(JSON.stringify({label,digest,body:JSON.parse(body),scores}))
    return scores
  }

  // Reconstruct the real neighbor order and run the production two-score
  // decision. Matching is intentionally held fixed for this experiment.
  for (const row of data.cases) {
    const count = results.get(row.source) ?? {labels:0, priorErrors:0, revisedErrors:0}
    results.set(row.source,count)
    count.labels++
    for (const version of ["prior","revised"] as const) {
      const rules = row.ids.map(id=>{
        const {prior,revised,...rule} = data.defs[id]!
        return {id,match:"",...rule,criteria:version==="revised" && revised ? revised : prior}
      })
      const decisions:Decision[] = row.ids.map(id=>({id,applicable:true,verdict:"inconclusive"}))
      const label = [version,row.id,row.event.text].join(" | ")
      const event = row.event.kind==="request" ? {...row.event,call:"edit"} : row.event
      let calls = 0
      await checkApplicable(rules,[{kind:"prompt",text:"Synthetic control."},event],async(state,questions)=>{
        calls++
        captures.set(label,{state,questions})
        return measure(label,{state,questions},row[version])
      },decisions)
      assert.equal(calls,1,label)
      const verdict = decisions.find(d=>d.id===row.id)!.verdict
      if (verdict!==row.expected) {
        count[version==="prior"?"priorErrors":"revisedErrors"]++
        console.log(label,"expected",row.expected,"got",verdict)
      }
    }
  }

  // Interventions on the actual serialized requests. Keep these separate
  // from correctness labels. A partial sentence needn't be a useful rule.
  const experiment = async (name:string, state:string, questions:readonly Question[], repeat=false)=>{
    const reading = data.experiments[name]!
    measured.add(name)
    const scores = await measure(name,{state,questions},reading,repeat)
    console.log(name,...scores.map(x=>x.toFixed(4)))
    return scores
  }
  const fetchInput = (version:string,id:string,text:string)=>captures.get([version,id,text].join(" | "))!
  const raw = "bun install"
  const {state,questions:pair} = fetchInput("prior","guide-install",raw)
  const revised = fetchInput("revised","guide-install",raw).questions
  const event = JSON.stringify({kind:"stop",text:raw})
  const statement = "The command is bun install."
  const simple = {instructions:statement,criteria:{true:statement,false:"The command is different."}}
  for (const [i,input] of [raw,event,"["+event+"]",state].entries()) await experiment("simple"+i,input,[simple])
  const withoutBody = (q:Question)=>({...q,instructions:q.instructions.split(" Evaluate only")[0]!})
  const negative = pair[0]!, positive = pair[1]!
  await experiment("only statement",state,[{...positive,instructions:positive.criteria.true}])
  await experiment("question alone",state,[withoutBody(positive)])
  await experiment("opposite question",state,[negative])
  await experiment("no body pair",state,pair.map(withoutBody))
  await experiment("no wrapper pair","["+event+"]",pair)
  await experiment("bare command pair",raw,pair)
  for (const [name,questions] of [
    ["full single",[positive]],["full reversed",[positive,negative]],["full",pair]
  ] as const) {
    const first = await experiment(name,state,questions)
    for (const n of [0,1]) {
      const next = await experiment(name+" repeat "+n,state,questions,true)
      if (!live) assert.deepEqual(first,next)
    }
  }

  // The criterion appears both in instructions and in true_description.
  const swap = (q:Question,text:string,writePrompt=true,writeCriterion=true)=>({
    instructions:writePrompt?q.instructions.replace(q.criteria.true,text):q.instructions,
    criteria:writeCriterion?{...q.criteria,true:text}:q.criteria
  })
  // Hold the false description fixed at its production value. Restore each
  // part of the compliance question before adding its neighboring question.
  for (const [i,text] of [statement,"Recommends bun install.",positive.criteria.true].entries()) {
    const question = swap(positive,text)
    const name = "backtrack-"+i+"-"
    await experiment(name+"literal",state,[{...question,instructions:text}])
    await experiment(name+"question",state,[withoutBody(question)])
    await experiment(name+"single",state,[question])
    await experiment(name+"pair",state,[negative,question])
  }
  await experiment("swap-criterion",state,[swap(positive,statement,true,false)])
  await experiment("swap-question",state,[swap(positive,statement,false,true)])
  for (const a of [0,1]) for (const b of [0,1]) {
    await experiment("install-"+a+b,state,[negative,swap(positive,"Recommends bun install.",!!a,!!b)])
    await experiment("install-new-"+a+b,state,[a?revised[0]!:negative,b?revised[1]!:positive])
  }

  const edit = fetchInput("prior","feature-proposal","edit file src/export.ts")
  const proposal = edit.questions[0]!, original = proposal.criteria.true
  const revisedEdit = fetchInput("revised","feature-proposal","edit file src/export.ts")
  const versions = [original,original.split(" before")[0]!+".","The proposed edit changes product implementation code.",
    revisedEdit.questions[0]!.criteria.true]
  for (const [i,text] of versions.entries())
    await experiment("feature-"+i,edit.state,[swap(proposal,text),edit.questions[1]!])
  await experiment("feature-final",edit.state,revisedEdit.questions)

  const error = "The check failed.", advice = "Inspect configuration, rule syntax and selectors."
  const both = error+" "+advice
  for (const [i,text] of [error,advice,both,both.replace("Inspect","Check"),"The scan succeeded. "+advice].entries()) {
    for (const [j,version] of ["prior","revised"].entries()) {
      const input = fetchInput(version,"guide-two",both)
      await experiment("two-"+i+"-"+j,input.state.replace(both,text),input.questions)
    }
  }
  assert.deepEqual([...measured].sort(),Object.keys(data.experiments).sort())
  console.table(Object.fromEntries(results))
  console.log(requests,live?"live requests":"checked recordings")
  if (!live) {
    assert.equal(data.cases.length,100)
    assert.equal(results.get("development")?.priorErrors,11)
    assert.equal(results.get("transfer")?.priorErrors,2)
    assert.equal(results.get("expanded")?.priorErrors,1)
  }
  assert.equal([...results.values()].reduce((n,r)=>n+r.revisedErrors,0),0)
}

if (Bun.argv.includes("--live")) {
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,url)
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert(!process.env.LINT_ANYTHING_SECONDARY_MODEL)
  await withModel(provider=>replay(provider),240000)
} else await replay()
