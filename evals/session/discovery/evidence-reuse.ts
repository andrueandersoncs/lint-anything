// bun --no-env-file evals/session/discovery/reuse.ts --shorter
// Hold the observed paths fixed. Only the original requests have recorded
// scores. The alternative bodies are compared for equality and never scored.
import assert from "node:assert/strict"
import { batchKey } from "../../../session/batch.ts"
import type { Passage } from "../../../session/types.ts"
import { planSessionRequests, type Question } from "../../../src/decision-model.ts"
import { model } from "../incremental-plan.ts"

// Isolate passageState in session/learning.ts. Keep field order, the paired
// assistant selection and all human text, including refusals in other fields.
function shorten(evidence:string) {
  const offset=evidence.lastIndexOf("\n")+1
  const state=evidence.slice(offset)
  if(!state.startsWith('{"passages":')) return evidence
  const {passages}:{passages:Passage[]}=JSON.parse(state)
  assert.equal(JSON.stringify({passages}),state)
  for(const field of passages) {
    if(field.kind!=="comment" || field.annotations?.length!==1) continue
    const quote=field.annotations[0]!
    if(quote.comment===field.text) delete quote.comment
  }
  return evidence.slice(0,offset)+JSON.stringify({passages})
}

type Request = {key:string}
export class EvidenceReuse {
  private bodies=new Map<string,string>()
  private originalKeys=new Map<string,string>()
  private shorterKeys=new Map<string,string>()
  private changed={requests:0,questions:0,originalTokens:0,originalBytes:0,shorterBytes:0}
  private groups=new Map<string,{secondRequests:number; originalHits:number; projectedHits:number}>()

  observe(key:string,body:string,evidence:string,questions:readonly Question[],tokens:number) {
    if(this.bodies.has(key)) return
    const input=shorten(evidence)
    this.originalKeys.set(key,batchKey(model,evidence,questions))
    this.shorterKeys.set(key,batchKey(model,input,questions))
    if(input===evidence) {
      this.bodies.set(key,body)
      return
    }
    const plan=planSessionRequests(input,questions,{model,format:"gemini"})
    assert.equal(plan.requests.length,1)
    assert.equal(plan.oversized.length,0)
    const shorter=plan.requests[0]!.body
    this.bodies.set(key,shorter)
    this.changed.requests++
    this.changed.questions+=questions.length
    this.changed.originalTokens+=tokens
    this.changed.originalBytes+=Buffer.byteLength(body)
    this.changed.shorterBytes+=Buffer.byteLength(shorter)
  }

  compare(group:string,start:Request[],end:Request[],warm:Request[]) {
    // Same URL and model throughout. Compare complete serialized bodies,
    // including the questions, separately within each two-message session.
    const hits=(keys:Map<string,string>)=>{
      const first=new Set(start.map(c=>keys.get(c.key)!))
      return end.filter(c=>first.has(keys.get(c.key)!))
    }
    const actual=hits(this.originalKeys)
    const possible=hits(this.shorterKeys)
    assert.deepEqual(end.filter(c=>!actual.includes(c)),warm)
    assert.deepEqual(possible,hits(this.bodies))
    assert.deepEqual(possible,actual)
    const row=this.groups.get(group) ?? {secondRequests:0,originalHits:0,projectedHits:0}
    row.secondRequests+=end.length
    row.originalHits+=actual.length
    row.projectedHits+=possible.length
    this.groups.set(group,row)
  }

  report() {
    const distinct=new Set(this.bodies.values()).size
    assert.equal(distinct,this.bodies.size)
    assert.equal(this.changed.requests,29)
    assert.equal(this.changed.questions,105)
    assert.equal(this.changed.originalTokens,16607)
    console.log("Distinct requests on fixed paths", {original:this.bodies.size,shorter:distinct})
    console.log("Changed distinct requests",this.changed)
    console.table(Object.fromEntries(this.groups))
  }
}
