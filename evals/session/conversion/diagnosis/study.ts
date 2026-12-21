import { replay,quietReport } from "../../../../session/replay.ts"
import { recorded,live } from "../../authoring-tree/decision.ts"
import {parseRule} from "../../../../session/rules.ts"
import { Schema } from "effect"
import { Suite } from "../../../../session/learning-store.ts"
import short from "./short.json"
if(live && !process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/diagnosis/study")
const rule=parseRule(short.rules[0]!.id,short.rules[0]!.markdown)
const suite=Schema.decodeUnknownSync(Suite)(short.examples)
const bodies=[
  rule.body,
  "Explain the finding by comparing a detail from the flagged item with the applicable requirement from the rule file.",
  "Base the diagnosis on what the flagged item actually does and what the rule file requires.",
  "Use the rule file and the item at its reported location to explain how the item meets or violates the requirement.",
  "Give a concrete comparison between the code at the flagged location and the rule in its file. A score alone cannot explain the finding.",
  "When explaining a lint-anything finding, cite the relevant behavior in the item and the corresponding requirement in the rule file."
]
const resolved=[]
for(const body of bodies){
  const rows=await replay([{...rule,body}],new Map([[rule.id,[suite[2]!]]]),ask,quietReport(),"Retry")
  const fixed=[...rows.values()].at(-1)!.decisions.get(rule.id)?.resolves===true
  resolved.push(fixed)
  console.log(fixed?"Credited":"Not credited",body)
}
if(!Bun.deepEquals(resolved,[false,true,true,false,true,true]))throw Error("Changed correction attribution")
