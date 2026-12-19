import { evaluationGraph } from "./baseline.ts"
// Actual installed Codex scripts in isolated synthetic checkouts. Verify
// complete instructions and every intervention in the host response.
// Verdict-only abstentions and correction credit are scored in run.ts.
import { pkg } from "../../hosts-project.ts"
import { parseRule } from "../../../../session/rules.ts"
import { archived as archive, original as priorComparison } from "./contrast/graph.ts"
import { checkout } from "./transport.ts"
import { cases, withoutEnforcement } from "./cases.ts"
import { journeys, enforcement } from "./journeys.ts"
import freezes from "./freezes.json"

for (const archived of [true, false]) {
  const rules = archived ? await archive() : await evaluationGraph()
  const original = freezes.draft.originals["eval-enforcement"]
  if (archived) rules.push(parseRule(enforcement, original))
  const p = archived ?
    await checkout(rules, ["evaluation/scores","evaluation/holdout-scores"], "installed-scores") :
    await checkout(rules, ["evaluation/reduced","evaluation/confirmation-scores","evaluation/adapter-scores","evaluation/contrast/review","evaluation/contrast/scores"], "contrast/installed")
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.setup()
    for (const rule of rules) {
      const path = ".lint-anything/session/" + rule.id + ".md"
      await Bun.write(p.path(path), rule.id === enforcement ? original :
        archived && rule.id === "eval-comparison" ? await priorComparison() : await Bun.file(path).text())
    }
    const invoke = (name:string,data:object) => p.run([process.execPath, "--no-env-file",
      pkg + "/skills/lint-anything/scripts/" + name + ".js", "codex"], data)
    let failures=0, prompts=0, blocks=0
    const set = archived ? [...journeys, ...await cases("holdout")] :
      [...journeys.map(withoutEnforcement), ...await cases("confirmation")]
    for (const {id, steps} of set) {
      let followed = false
      for (const [i,step] of steps.entries()) {
        const msg = step.event
        const prompt = msg.kind === "prompt"
        const args = prompt ? {hook_event_name:"UserPromptSubmit",prompt:msg.text} :
          {hook_event_name:"Stop",last_assistant_message:msg.text,stop_hook_active:followed}
        const res = JSON.parse(await invoke(prompt ? "prompt" : "stop", {session_id:"fixture-"+id,...args}) || "{}")
        const context:string = res.hookSpecificOutput?.additionalContext ?? ""
        const block = res.decision === "block"
        const sent = rules.filter(r => r.body && context.includes(r.body)).map(r=>r.id).sort()
        const stopped = rules.filter(r => r.body && res.reason?.includes(r.body)).map(r=>r.id).sort()
        if (!Bun.deepEquals(sent, [...step.disclose ?? []].sort()) ||
            !Bun.deepEquals(stopped, [...step.block ?? []].sort()) || block !== !!step.block?.length ||
            (prompt && !step.disclose?.length && !!context)) {
          console.log("Miss", id, i+1, sent, stopped, block, context.length)
          failures++
        }
        if (prompt) prompts++
        if (block) blocks++
        followed = block
      }
    }
    console.log({archived,prompts,blocks,failures})
    if (failures) process.exitCode=1
  } finally { await p.close() }
}
