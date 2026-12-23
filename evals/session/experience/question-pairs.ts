// Given the exact baseline and stripped recordings, pair only byte-equal
// requests after removing Match/Guard labels. Never fill a missing answer
// from a different batch, even if it contains the same question.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../../src/decision-model.ts"
import { yes, no } from "../../../session/enforcement.ts"
import { model } from "../incremental-plan.ts"

const path = Bun.argv[Bun.argv.indexOf("--pairs")+1]
assert(path, "Supply the stripped graph-batches.json recording from 9b9ea55.")
const stripped: Record<string,[number,number[]]> = await Bun.file(path).json()
const bucket = (score:number)=>yes(score)?"yes":no(score)?"no":"unknown"
const paired = new Set<string>()
const summary: Record<string,Record<string,number>> = {}
const prefix=/^(Match|Guard) \[([^\]]+)\] /
const results: {rule:string; before:number; after:number; input:string; question:string}[]=[]
export function compare(input:string,questions:readonly Question[],scores:number[]) {
  if(!questions.some(q=>prefix.test(q.instructions)))return
  const clean=questions.map(q=>({...q,instructions:q.instructions.replace(prefix,"")}))
  const plan=planSessionRequests(input,clean,{format:"gemini",model})
  assert.equal(plan.requests.length,1)
  const key=Bun.SHA256.hash(plan.requests[0]!.body,"hex")
  const row=stripped[key]
  const kind=prefix.exec(questions[0]!.instructions)![1]!
  const count=summary[kind]??={matched:0,unpaired:0,questions:0}
  if (!row) {
    count.unpaired!++
    return
  }
  paired.add(key)
  count.matched!++
  assert.equal(scores.length,row[1].length)
  for (const [i,before] of scores.entries()) {
    const q=questions[i]!
    const label=prefix.exec(q.instructions)!
    assert.equal(label[1],kind)
    const after:number=row[1][i]!
    assert(Number.isFinite(after) && after>=0 && after<=1)
    count.questions!++
    const a=bucket(before), b=bucket(after), change=a+" → "+b
    count[change]=(count[change]??0)+1
    if(a!==b)results.push({rule:label[2]!,before,after,input,question:clean[i]!.instructions})
  }
}
export function report() {
  console.log({pairedRequests:paired.size,changed:results.length,rules:new Set(results.map(r=>r.rule)).size,summary})
  if(Bun.argv.includes("--detail"))for(const r of results)console.log(JSON.stringify(r))
}
