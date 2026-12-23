// Reconstruct every byte of the synthetic Google requests, including API
// keys for the questions. Never record an API credential or a session.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../../src/decision-model.ts"
import { withModel } from "../../../session/model.ts"
import { model, url } from "../incremental-plan.ts"
import data from "./question-labels.json"

const dump = Bun.argv.includes("--requests")
const live = Bun.argv.includes("--live")
const rows:[string,number,number[]][] = await Bun.file(import.meta.dir+"/question-isolation.json").json()
assert(!dump || !live,"Export recorded requests offline")
let calls=0, tokens=0
if (live) {
  await import("../../../dev/model.ts")
  assert(process.env.LINT_ANYTHING_MODEL===model && process.env.LINT_ANYTHING_ENDPOINT===url && process.env.LINT_ANYTHING_API_KEY)
}
for (const [id,x] of Object.entries(data)) {
  const at=x.questions.findIndex(q=>q.instructions.includes("["+id+"]"))
  assert(at>=0)
  const event=JSON.parse(x.input.split("\n").at(-1)!)[0]
  const text=(event.event??event).text
  async function probe(arm:string,qs:Question[],position=0,input=x.input,names?:string[]) {
    const plan=planSessionRequests(input,qs,{format:"gemini",model})
    assert.equal(plan.requests.length,1)
    const request=JSON.parse(plan.requests[0]!.body)
    if(names)request.questions=Object.fromEntries(Object.values(request.questions).map((q,i)=>[names[i],q]))
    const body=JSON.stringify(request)
    const keys=Object.keys(request.questions)
    const [key,usage,saved]=rows[calls++]!
    assert.equal(Bun.SHA256.hash(body,"hex"),key,arm)
    assert.equal(keys.length,saved.length)
    let scores=saved
    if(live) {
      const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json",
        "x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},body})
      assert(r.ok,"HTTP "+r.status)
      const reply=await r.json() as {answers:Record<string,{noul:number}>}
      scores=keys.map(k=>reply.answers[k]!.noul)
    }
    tokens+=usage
    assert(scores.every(s=>Number.isFinite(s) && s>=0 && s<=1))
    if(arm==="original"||arm==="stripped") {
      assert.equal(key,x.arms[arm].key)
      assert.deepEqual(saved,x.arms[arm].scores)
      if(live) {
        const actual=await withModel(ask=>ask(input,qs),20000)
        assert.deepEqual(actual,scores,"Provider and project scores differ")
      }
    }
    if (dump) console.log(JSON.stringify({id,arm,focus:keys[position],key,body,scores}))
    else console.log(id,arm,keys[position],scores[position])
    return scores
  }
  for (const arm of ["original","stripped"] as const) {
    const qs=x.questions.map(q=>arm==="original"?q:{...q,instructions:q.instructions.replace(/^(Match|Guard) \[[^\]]+\] /,"")})
    const q=qs[at]!
    const names=qs.map((_,i)=>"i"+i)
    const all=await probe(arm,qs,at)
    const alone=await probe(arm+" alone",[q])
    const retained=await probe(arm+" alone with original key",[q],0,x.input,[names[at]!])
    await probe(arm+" renamed keys",qs,at,x.input,qs.map((_,i)=>"item"+(i+100)))
    const reversed=await probe(arm+" reversed",qs.toReversed(),qs.length-at-1,x.input,names.toReversed())
    const first=await probe(arm+" first",[q,...qs.filter((_,i)=>i!==at)])
    await probe(arm+" plain evidence",[q],0,text)
    if(!live) {
      assert.deepEqual(all,reversed.toReversed())
      assert.deepEqual(alone,retained)
      assert.equal(first[0],alone[0])
    }
    if(arm==="original") continue
    for(const word of ["Match","Guard","Fact","Question","Check","Test","Verify","A","1","-","[ ]","\n","Match:","Match [0]",
      "Match [evaluation-findings]","Match [finish-deferred]","Guard [evaluation-findings]","Guard [finish-deferred]"]) {
      await probe("prefix "+JSON.stringify(word),[{...q,instructions:word+" "+q.instructions}])
    }
    const fact=q.instructions.replace(/^.*?\? /,"")
    for (const instructions of [fact,"Is this true? "+fact,q.instructions])
      await probe("binary "+instructions,[{instructions,criteria:{true:"Yes",false:"No"}}],0,text)
  }
}
assert.equal(rows.length,calls)
if (!dump) console.log({calls,recordedTokens:tokens})
