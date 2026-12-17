import { evaluate } from "../../session/engine.ts"
import { development, flat } from "./receipt-flat-plan.ts"
import { judge, replay, type Scores } from "./receipt-flat-judge.ts"

const candidateRun = Bun.argv[3] === "candidate"
const active = candidateRun ? (await import("./receipt-flat-rules.ts")).candidate : flat
const path = import.meta.dir + (candidateRun ? "/receipt-flat-candidate.json" : "/receipt-flat-dev.json")
const file = Bun.file(path)
if (Bun.argv[2]==="live") {
  if (await file.exists()) throw Error("Preserve development evidence")
  const decisions: Scores = {}
  const ask = await judge(decisions,active,30000)
  const rows = []
  for (const {prompt,expected} of development) {
    const batches:string[] = []
    const answers = await evaluate(active,[{kind:"prompt",text:prompt}],ask([prompt],batches))
    const observed = answers.filter(a=>a.applicable).map(a=>a.id)
    rows.push({prompt,expected,observed,batches})
    await Bun.write(file,JSON.stringify({rules:active,decisions,rows},null,2)+"\n")
  }
}
const data = await Bun.file(path).json()
if (data.rows.length!==development.length || !Bun.deepEquals(data.rules,active))
  throw Error("Changed development fixture")
let exact = 0
for (const [i,{prompt,expected}] of development.entries()) {
  const row = data.rows[i]
  const observed = await replay(data.decisions,active,[prompt],row.batches,false)
  if (prompt!==row.prompt || !Bun.deepEquals(observed,row.observed) || !Bun.deepEquals(expected,row.expected))
    throw Error("Unexpected development observation")
  if (Bun.deepEquals(observed,expected.toSorted())) exact++
  else console.log("Mismatch",prompt,expected,observed)
}
console.log("exact",exact,"of",development.length)
console.log("tokens",Object.values(data.decisions as Scores).reduce((n,b)=>n+b.inputs,0))
