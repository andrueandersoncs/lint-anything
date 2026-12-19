import { hash, parseRule } from "../../../../../session/rules.ts"
import type { Ask } from "../../../../../session/model.ts"
import { model, url } from "../../../incremental-plan.ts"
import { here, live, recorded } from "../../decision.ts"
import { comparison } from "../journeys.ts"

import peers from "./peers.json"

export const original = () => Bun.file(import.meta.dir+"/original.md").text()
export async function archived() {
  const old = parseRule(comparison,await original())
  return [...Object.entries(peers).map(([id,md])=>parseRule(id,md)),old]
    .sort((a,b)=>a.id<b.id?-1:1)
}

// Keep prior decisions intact. Only new requests enter review.json.
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
export async function review(name:string):Promise<Ask> {
  const saved = {...await Bun.file(here("evaluation/confirmation-scores.json")).json(), ...await Bun.file(here(name+".json")).json()}
  const panel = await Bun.file(import.meta.dir+"/scores.json").json()
  const ask = await recorded("evaluation/contrast/review")
  return (evidence,questions)=>{
    const key=hash(JSON.stringify({model,url,evidence,questions}))
    const batch=saved[key] ?? panel[key]
    if(!batch) return ask(evidence,questions)
    if(batch.scores.length!==questions.length || batch.scores.includes(null)) throw Error("Incomplete decision")
    return batch.scores
  }
}
