import {beforeLookup} from "../../authoring-tree/evaluation/baseline.ts"
import branches from "./branches.json"
import {graph as prior} from "../commands/graph.ts"
import {parseRule,serialize,validate} from "../../../../session/rules.ts"
import {cases,input} from "./practices.ts"
import type {Suites} from "../../../../session/replay.ts"
export {prior}
export const examples:Suites=new Map()
const nodes=new Map(prior.map(r=>[r.id,r]))
for(const {id,markdown} of branches){
  const rule=parseRule(id,markdown)
  const existing=nodes.get(id)
  if(existing){
    if(rule.criteria||serialize(existing)!==markdown)throw Error("Conflicting parent "+id)
    continue
  }
  if(!rule.criteria){nodes.set(id,rule);continue}
  const suite=input(cases.find(c=>c.id===id)!)
  examples.set(id,[...suite.examples,...suite.final])
  nodes.set(id,rule)
}
export const graph=[...nodes.values()].sort((a,b)=>a.id<b.id?-1:1)
validate(graph)
export async function installed(){
  const snapshot=(rules:typeof graph)=>rules.map(r=>[r.id,serialize(r)])
  if(!Bun.deepEquals(snapshot(await beforeLookup()),snapshot(graph)))throw Error("Different installed graph")
  for(const [id,suite] of examples)
    if(!Bun.deepEquals(await Bun.file(".lint-anything/examples/session/"+id+".json").json(),suite))
      throw Error("Different deployed examples "+id)
}

export async function archived(name:string){
  const saved:{id:string;markdown:string}[]=await Bun.file(import.meta.dir+"/"+name+".json").json()
  const nodes=new Map(prior.map(r=>[r.id,r]))
  for(const {id,markdown} of saved){
    const existing=nodes.get(id)
    if(existing && serialize(existing)!==markdown)throw Error("Changed prior node "+id)
    nodes.set(id,parseRule(id,markdown))
  }
  const rules=[...nodes.values()].sort((a,b)=>a.id<b.id?-1:1)
  validate(rules)
  return rules
}
