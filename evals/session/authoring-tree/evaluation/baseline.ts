// Reproduce the exact eight-node graph evaluated before the new branches.
// Keep fail-closed checks on missing IDs and changed decision inputs.
import { loadRules, parseRule, serialize } from "../../../../session/rules.ts"
// Preserve the forty-node peer panel measured before static retirement.
export async function beforeRetirement() {
  const graph=(await loadRules()).filter(r=>!r.id.startsWith("dev-") && !r.id.startsWith("la-"))
  if(graph.length!==40) throw Error("Expected the practice panel")
  const file=".lint-anything/session/rule-false-positive.md"
  const original=(await Bun.$`git show ${"d3040d602756d08b9a067753de4f1f502427572e:"+file}`.quiet()).text()
  return graph.map(r=>r.id==="rule-false-positive"?parseRule(r.id,original):r)
}
// Frozen matching question used by all studies through the diagnosis panel.
async function beforeOptimizationEdit(){
  return (await beforeRetirement()).map(rule=>rule.id==="rule-optimization" ?
    {...rule,match:"The user wants a new or improved lint-anything check for project files or data. Exclude false alarm corrections, consolidation of existing rules and checks of agent behavior."} : rule)
}
export async function baseline(current=false){
  const names = new Set(["history-learning","history-evidence","history-order","history-scope",
    "rule-authoring","rule-false-positive","rule-maintenance","rule-optimization"])
  const rules=(current ? await loadRules() : await beforeOptimizationEdit()).filter(rule=>names.has(rule.id))
  if(rules.length!==names.size) throw Error("Run from the repository root with the original authoring graph present")
  return rules
}

// This historical study has frozen batches for the eleven nodes before
// guide migration. The guides study replays the complete installed graph.
const migrated = new Set(["bun-clients","bun-sqlite","bun-redis","bun-postgres","bun-socket"])
// These studies predate verdict scopes. Reuse the exact archived rule and
// reject any difference beyond the independently tested scope declaration.
export const originalClaims = () => Bun.file(import.meta.dir+"/contrast/claims-original.md").text()
export async function beforePractices(){
  const added = new Set(["feature-work","feature-proposal","feature-delivery","feature-verification",
    "project-practices","practice-rules","finish-cleanup"])
  const graph = (await beforeOptimizationEdit()).filter(r=>!added.has(r.id))
  if(graph.length!==33) throw Error("Expected the original diagnosis graph")
  return graph
}
// Historical peer panels use their original graph. The latest diagnosis
// migration checks all installed IDs, content and examples separately.
export async function beforeDiagnosis(){
  const original=(await import("../../conversion/commands/branches.json")).default.find(r=>r.id==="guide-zero")!
  const graph=(await beforePractices()).filter(r=>r.id!=="finding-diagnosis")
  if(graph.length!==32)throw Error("Expected the original lookup graph")
  return graph.map(rule=>rule.id===original.id?parseRule(original.id,original.markdown):rule)
}
export async function beforeLookup(){
  const added = new Set((await import("../../conversion/lookup/verified.json")).default.rules.map(r=>r.id))
  const graph=(await beforeDiagnosis()).filter(r=>!added.has(r.id))
  if(graph.length!==31) throw Error("Expected the original report graph")
  return graph
}
export async function beforeFindings(){
  const added = new Set((await import("../../conversion/findings/branches.json")).default.map(r=>r.id))
  const graph=(await beforeLookup()).filter(r=>!added.has(r.id))
  if(graph.length!==27) throw Error("Expected the original command graph")
  return graph
}
// Preserve the exact 17 nodes that existed before the command migration.
// The conversion peer replay compares them to every currently installed node.
export async function beforeCommands(){
  const added = new Set((await import("../../conversion/commands/branches.json")).default.map(r=>r.id))
  const graph=(await beforeFindings()).filter(r=>!added.has(r.id))
  if(graph.length!==17) throw Error("Expected the original scoped project graph")
  return graph
}
export async function beforeVerdictScopes(){
  const graph=await beforeCommands()
  const archived=parseRule("eval-claims",await originalClaims())
  const current=graph.find(r=>r.id===archived.id)
  if(!current || serialize({...current,checkEvidence:undefined})!==serialize(archived))
    throw Error("Reporting rule differs from archived evidence")
  return graph.map(r=>r===current?archived:r)
}
export async function auditGraph() {
  const rules=(await beforeVerdictScopes()).filter(r=>!migrated.has(r.id))
  if(rules.length!==12) throw Error("Expected the twelve-node development audit graph")
  return rules
}
export async function evaluationGraph() {
  return (await auditGraph()).filter(r=>r.id!=="development-audit")
}
