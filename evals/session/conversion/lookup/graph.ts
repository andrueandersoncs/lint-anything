import {graph as prior} from "../findings/graph.ts"
import {parseRule,validate} from "../../../../session/rules.ts"
import verified from "./verified.json"
export {prior}
export function expand(candidate:typeof verified){
  const additions=candidate.rules.map(r=>parseRule(r.id,r.markdown))
  const graph=[...prior,...additions].sort((a,b)=>a.id<b.id?-1:1)
  validate(graph)
  return graph
}
export const graph=expand(verified)
