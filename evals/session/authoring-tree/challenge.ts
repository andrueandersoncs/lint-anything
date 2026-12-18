import { here, seed, provider } from "./decision.ts"
import type { Event } from "../../../session/types.ts"
const cases: {id:string|null;prompt:string;report?:string;verdict:string}[] = await Bun.file(here("seed-challenge.json")).json()
const rules=await seed()
const judge=await provider("challenge-scores")
for(const [i,c] of cases.entries()){
  const events:Event[] = [{kind:"prompt",text:c.prompt}]
  if(c.report)events.push({kind:"stop", text:c.report})
  const steps=await judge(rules,events)
  const sent=steps[0]!.sent
  const result=steps.at(-1)!
  const verdict=result.decisions.find(d=>d.id===c.id)?.verdict
  const ok=c.id===null ? !sent.length && !result.reply.block :
    sent.includes(c.id) && verdict===c.verdict && !!result.reply.block===(c.verdict==="violation")
  console.log(i,c.id??"control",sent.join(","),verdict??"-",ok?"ok":"miss")
  if(!ok) process.exitCode=1
}
