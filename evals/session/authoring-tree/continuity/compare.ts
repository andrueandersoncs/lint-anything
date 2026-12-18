// Frozen comparison. No exports, tools or coding workspace enter the trial.
import {invoke} from "../../coding-memory.ts"
import {hash, loadRules, serialize} from "../../../../session/rules.ts"
import {here, live, provider, save} from "../decision.ts"

export type Pair = {
  task:string; arm:"skill"|"tree"; digest:string; model:string; draft:string; cost:number; ms:number
  failure?:string; sent:string[]; systemCharacters:number
}
export function shuffle<T>(rows:T[]) {
  let seed=1847
  return rows.map(value=>({value,key:(seed=seed*16807%2147483647)}))
    .sort((a,b)=>a.key-b.key).map(row=>row.value)
}
export async function compare(path:string,tasks:{id:string;prompt:string}[],contract:string,
  baseline:string,render:(data:any)=>string) {
  const file = Bun.file(here(path+"/authors.json"))
  const rows:Pair[] = await file.exists() ? await file.json() : []
  const model="claude-sonnet-5-5", rules=await loadRules()
  if(rules.length!==8) throw Error("Expected the eight authoring nodes")
  const route=await provider(path+"/routing")
  const order=shuffle(tasks)
  let cursor=0
  async function worker() {
    while(cursor<order.length) {
      const index=cursor++
      const {id:task,prompt}=order[index]!
      const [step]=await route(rules,[{kind:"prompt",text:prompt}])
      const arms=["skill","tree"] as const
      for(const arm of index%2 ? [...arms].reverse() : arms) {
        const context=arm==="skill"?baseline:step!.reply.guidance??""
        const system=contract+"\n\n"+context
        const sent=arm==="tree"?step!.sent:[]
        const digest=hash(JSON.stringify({task,model,system,prompt,arm,sent}))
        const prior=rows.find(r=>r.task===task&&r.arm===arm)
        if(prior) {
          if(prior.digest!==digest||!Bun.deepEquals(sent,prior.sent))throw Error("Input changed "+task)
          continue
        }
        if(!live)throw Error("Missing author response "+task)
        const {value,...reply}=await invoke(model,system,prompt,0.12)
        let draft=""
        try{draft=render(value)} catch { /* malformed output fails all cases */ }
        rows.push({task,arm,digest,sent,draft,systemCharacters:system.length,...reply,
          failure:reply.failure??(draft?undefined:"invalid")})
        save(file.name!,rows)
        console.log(rows.length,task,arm,reply.failure??(draft?"saved":"invalid"))
      }
    }
  }
  await Promise.all(Array.from({length:4},worker))
  if(rows.length!==tasks.length*2) throw Error("Incomplete pairs")
  return rows
}
export function renderRule(value:any) {
  if(!value?.criteria || !Object.keys(value).every(k=>["match","criteria","body","evidence","enforce"].includes(k)))return ""
  return serialize({...value,id:"practice"})
}
