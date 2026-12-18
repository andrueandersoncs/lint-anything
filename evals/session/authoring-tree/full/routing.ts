import { tasks, controls } from "./holdout.ts"
import { corpus } from "./install.ts"

const read = (name:string) => Bun.file(import.meta.dir+"/"+name+".json").json()
const rules = await corpus()
const expected:Record<string,{required:string[],optional:string[]}> = await read("expected")
for (const [routes,scores] of [["deliveries","routing"],["conditions","condition-scores"],["focused","focused-scores"]] as const) {
  const received: Record<string,{sent:string[],matched:string[]}> = await read(routes)
  const batches: {tokens:number,requests:number}[] = Object.values(await read(scores))
  const totals = {required:0,supplied:0,complete:0,sent:0,extra:0,withExtra:0,overflow:0,budgetOmissions:0,
    unwantedControls:0,requests:0,tokens:0}
  console.log(routes)
  for (const {id} of tasks) {
    const {required,optional} = expected[id]!
    const relevant = [...required,...optional]
    if (!required.length || new Set(relevant).size !== relevant.length ||
        relevant.some(key=> !rules.find(r=>r.id===key)?.body)) throw Error("Invalid labels "+id)
    const {matched,sent} = received[id]!
    const missing = required.filter(key=>!sent.includes(key))
    const extra = sent.filter(key=>!relevant.includes(key))
    const dropped = matched.filter(key=>!sent.includes(key))
    totals.required += required.length
    totals.supplied += required.length - missing.length
    totals.complete += Number(!missing.length)
    totals.sent += sent.length
    totals.extra += extra.length
    totals.withExtra += Number(!!extra.length)
    totals.overflow += Number(!!dropped.length)
    totals.budgetOmissions += dropped.filter(key=>required.includes(key)).length
    if (missing.length) console.log(id, missing.map(k=>k+(dropped.includes(k)?" (budget)":"")).join(", "))
  }
  for (const [i] of controls.entries()) totals.unwantedControls += Number(!!received["control-"+(i+1)]!.sent.length)
  for (const batch of batches) {
    if (batch.tokens == null || batch.requests == null) throw Error("Usage unavailable")
    totals.requests += batch.requests
    totals.tokens += batch.tokens
  }
  console.log(totals)
}
