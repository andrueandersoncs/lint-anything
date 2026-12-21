import {inOriginal} from "./sources.ts"
// Exercise the entire inventory without author-supplied wording. A supported
// passage still needs behavioral verification before it can replace a file.
import { items } from "./inventory.ts"
import { recorded, live } from "../authoring-tree/decision.ts"
import { convert } from "../../../session/conversion.ts"
import { hash } from "../../../session/rules.ts"

const ask = await recorded("../conversion/extraction")
const selected = items.filter(i=>i.result==="candidate")
const conditions = new Set<string>()
const rows = await inOriginal(async()=>{
  const rows = []
  for (let i=0; i<selected.length; i+=4) {
    const batch=await Promise.all(selected.slice(i,i+4).map(async ({source})=>{
      const result = await convert({action:"draft",consent:true,practices:[{source}]},ask)
      if (!("candidates" in result) || !result.candidates || result.active!==false) throw Error("Missing inactive draft")
      for (const r of result.rules) if(r.id.startsWith("condition-")) conditions.add(r.id)
      return {...result.candidates[0],digest:hash(JSON.stringify(result.rules))}
    }))
    rows.push(...batch)
  }
  return rows
})
const snapshot=Bun.file(import.meta.dir+"/extracted.json")
if(live && !await snapshot.exists()) await Bun.write(snapshot,JSON.stringify(rows,null,2)+"\n")
if (!Bun.deepEquals(rows,await Bun.file(snapshot.name!).json())) throw Error("Review changed extraction results")
console.log({passages:items.length,candidates:rows.length,supported:rows.filter(r=>r.result==="supported").length,
  review:rows.filter(r=>r.result==="review").length,conditions:conditions.size})

// Pin the passages outside the automatic draft list too. Losing a review
// signal must fail replay even if every previously selected draft survives.
const queue=new Map<string,{revision:string; review:number[]; interpretations:number[]; skipped:number[]}>()
for(const {source,result,interpretation} of items){
  if(!("file" in source))throw Error("Expected a Markdown source")
  if(interpretation==="unavailable")throw Error("Incomplete interpretation check "+source.file)
  const entry=queue.get(source.file) ?? {revision:source.revision,review:[] as number[],interpretations:[] as number[],skipped:[] as number[]}
  if(result==="review")entry.review.push(source.line)
  if(interpretation==="suggested")entry.interpretations.push(source.line)
  if(result==="skip")entry.skipped.push(source.line)
  queue.set(source.file,entry)
}
const remaining=Object.fromEntries(queue)
const review=Bun.file(import.meta.dir+"/review.json")
if(live && !await review.exists())await Bun.write(review,JSON.stringify(remaining,null,2)+"\n")
if(!Bun.deepEquals(remaining,await Bun.file(review.name!).json()))throw Error("Changed Markdown review queue")
