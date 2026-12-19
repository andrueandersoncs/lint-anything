// Reproduce the exact eight-node graph evaluated before the new branches.
// Keep fail-closed checks on missing IDs and changed decision inputs.
import { loadRules } from "../../../../session/rules.ts"
export async function baseline(){
  const names = new Set(["history-learning","history-evidence","history-order","history-scope",
    "rule-authoring","rule-false-positive","rule-maintenance","rule-optimization"])
  const rules=(await loadRules()).filter(rule=>names.has(rule.id))
  if(rules.length!==names.size) throw Error("Run from the repository root with the original authoring graph present")
  return rules
}
