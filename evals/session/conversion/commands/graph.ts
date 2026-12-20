import branches from "./branches.json"
import { beforeFindings } from "../../authoring-tree/evaluation/baseline.ts"
import { parseRule,serialize,validate } from "../../../../session/rules.ts"
import { cases,fileFor,input } from "./practices.ts"
import { challenges } from "./final.ts"
import { items } from "../inventory.ts"
import { type Trace } from "../../../../session/learning-store.ts"

export const additions=branches.map(r=>parseRule(r.id,r.markdown))
export const examples=new Map<string,Trace[]>()
for(const row of cases) {
  const [id,line]=row
  const item=items.find(i=>"file" in i.source && i.source.file===fileFor(line)&&i.source.line===line)!
  const {examples:dev,final}=input(row,item.source,challenges[id]!)
  examples.set("guide-"+id,[...dev,...final])
}
const active = await beforeFindings()
export const prior=active.filter(r=>!additions.some(a=>a.id===r.id))
export const graph=[...prior,...additions].sort((a,b)=>a.id<b.id?-1:1)
validate(graph)
export async function installed(){
  if(!Bun.deepEquals(active.map(r=>[r.id,serialize(r)]),graph.map(r=>[r.id,serialize(r)])))throw Error("Different installed graph")
  for(const [id,suite] of examples)
    if(!Bun.deepEquals(await Bun.file(".lint-anything/examples/session/"+id+".json").json(),suite))
      throw Error("Different deployed examples "+id)
}

export async function archived(name:string){
  const draft:{id:string,markdown:string}[]=await Bun.file(import.meta.dir+"/"+name+".json").json()
  const rules=[...prior,...draft.map(r=>parseRule(r.id,r.markdown))].sort((a,b)=>a.id<b.id?-1:1)
  validate(rules)
  return rules
}
