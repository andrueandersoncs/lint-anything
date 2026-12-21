import {graph as prior} from "../lookup/graph.ts"
import {parseRule,validate} from "../../../../session/rules.ts"
import verified from "./verified.json"

export {prior}
// An uncertainty about code does not imply a successful CLI exit.
export const zeroMatch="The user explicitly asks about lint-anything exiting with status 0. Exclude questions about specific findings without an exit status."
const additional=verified.rules.map(r=>parseRule(r.id,r.markdown))
export const graph=[...prior.map(rule=>rule.id==="guide-zero"?{...rule,match:zeroMatch}:rule),
  ...additional].sort((a,b)=>a.id<b.id?-1:1)
validate(graph)
