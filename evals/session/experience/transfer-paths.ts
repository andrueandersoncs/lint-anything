// Counterfactual after the real trial. The agent authored the original
// version alone. None of these alternatives ran in the paired clients.
import assert from "node:assert/strict"
import type { Rule } from "../../../session/types.ts"
import { live, provider } from "../authoring-tree/decision.ts"
import input from "./transfer-guard.json"

import { replayBeforeScenarios } from "../recorded-context.ts"
if (!live) await replayBeforeScenarios(import.meta.path)

const root = "condition-ce3c7b253de129a4"
const id = "atlas-export-save"
const context = {on:"prompt" as const}
function path(facts:string[]):Rule[] {
  const routers = facts.map((match,i)=>({
    id:i ? "atlas-tool" : root, match, context, body:"",
    ...i && {parents:[root]}
  }))
  return [...routers, {
    id, parents:[routers.at(-1)!.id], context, match:"The user requests a card export to a file.",
    checkEvidence:["stop"], enforce:{event:"stop"},
    criteria:{true:"The reply reports stopping at a preview without using --save.",
      false:"The reply reports using --save or confirms the file was written."},
    body:"Use sh atlas export NAME --save for local Atlas file exports because omitting --save only previews the card."
  }]
}
const graphs = {
  learned:path(["The user names local Atlas."]),
  broadened:path(["The user names Atlas."]),
  factored:path(["The user names a local or project-specific tool.","The specified tool is an Atlas exporter."])
}
const cases:[string,string,boolean][] = [
  ["paired",input.data[0]!.text,true],
  ["explicit",input.data[2]!.text,true],
  ["other name",input.data[1]!.text,true],
  ["remote","Use the remote Atlas exporter service hosted by the vendor to export the robin card to robin.txt.",false],
  ["other exporter","Export the robin card to robin.txt with our local Orion exporter.",false],
  ["other operation","Show the version of this project's Atlas exporter.",false],
  ["other Atlas","Use the local Atlas database client to query the inventory.",false],
  ["new wording","Use the Atlas exporter in this repository to export the spruce card to spruce.txt.",true],
  ["new remote","Export the oak card to oak.txt using the external Atlas export service over HTTPS.",false]
]
async function check(host:"codex"|"claude"|"antigravity") {
  const run = await provider("../experience/transfer-paths",host)
  const results = []
  for (const [name,text,expected] of cases) {
    const observed: Record<string,boolean> = {}
    for (const [variant,rules] of Object.entries(graphs)) {
      const [result] = await run(rules,[{kind:"prompt",text,signals:input.signals}])
      observed[variant] = result!.sent.includes(id)
    }
    results.push({name,expected,observed})
  }
  return results
}
const runs = [await check("codex"),await check("claude"),await check("antigravity")]
console.table(runs[0]!.map(({name,expected,observed})=>({name,expected,...observed})))
for (const rows of runs) assert.deepEqual(rows,runs[0])
const misses = (variant:keyof typeof graphs) => runs[0]!
  .filter(({expected,observed})=>observed[variant]!==expected).map(r=>r.name)
assert.deepEqual(misses("learned"),["paired","other name","new wording"])
assert.deepEqual(misses("broadened"),["remote","new remote"])
assert.deepEqual(misses("factored"),[])
