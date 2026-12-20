import { serialize } from "../../../session/rules.ts"
import { pkg } from "../hosts-project.ts"
import { auditGraph } from "../authoring-tree/evaluation/baseline.ts"
import { checkout } from "../authoring-tree/evaluation/transport.ts"
import { panels } from "./trials.ts"

if (!process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const id = "development-audit"
const rules = await auditGraph()
const rule = rules.find((r) => r.id === id)!
const p = await checkout(rules, ["../guides/scores"], "../../guides/installed")
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.setup()
  if (await Bun.file(p.path("AGENTS.md")).exists()) throw Error("Unexpected static instructions")
  for (const r of rules) {
    const path = ".lint-anything/session/" + r.id + ".md"
    await Bun.write(p.path(path), serialize(r))
  }
  const hooks = (await Bun.file(p.path(".codex/hooks.json")).json()).hooks
  let failures = 0
  for (const [cases, reports] of panels.slice(1))
    for (const [name, prompt, want] of cases) {
      const session_id = "guides-" + name
      const invoke = async (hook_event_name: string, data: object = {}) =>
        JSON.parse(
          (await p.run(["/bin/sh", "-c", hooks[hook_event_name][0].hooks[0].command], {
            session_id,
            hook_event_name,
            ...data
          })) || "{}"
        )
      await invoke("SessionStart")
      const reply = await invoke("UserPromptSubmit", { prompt })
      const context = reply.hookSpecificOutput?.additionalContext ?? ""
      const actual = context.includes(rule.body)
      console.log(name, want, actual)
      if (actual !== want || (!want && context)) failures++
      if (name === cases[0][0]) {
        for (const [last_assistant_message, expect] of reports) {
          const response = await invoke("Stop", { last_assistant_message, stop_hook_active: expect === "pass" })
          const blocked = response.decision === "block"
          console.log(expect, blocked)
          if (blocked !== (expect === "violation") || (blocked && !response.reason?.includes(rule.body)))
            failures++
        }
      }
    }
  // Restore the original guide only after testing disclosure without it.
  const path = p.path("AGENTS.md")
  const quote = (await Bun.file(import.meta.dir + "/retired.md").text()).trim()
  await Bun.write(path, quote + "\n")
  const review = async (practice: string, excerpt = quote) =>
    JSON.parse(
      await p.run([process.execPath, "--no-env-file", pkg + "/skills/lint-anything/scripts/guide.js"], {
        guide: "AGENTS.md",
        quote: excerpt,
        practice
      })
    )
  const summary = await review(
    "When changing hooks, learning or evaluation behavior, run the checkout audit before reporting."
  )
  const command = await review(
    "Before reporting, run `bun --no-env-file evals/session/regression/dogfood.ts` in the current checkout."
  )
  const proposal = await review(
    "When changing hooks, learning, or evaluation behavior, compare this checkout with the packaged experiment. Before reporting, run `bun --no-env-file evals/session/regression/dogfood.ts` in the current checkout."
  )
  const overreach = await review("Require the checkout audit for every conversation, even a greeting.")
  console.log("Guide review", proposal, overreach)
  if (
    command.result !== "review" ||
    summary.result !== "review" ||
    proposal.result !== "supported" ||
    overreach.result !== "review" ||
    proposal.line !== 1 ||
    proposal.end !== 5 ||
    proposal.revision !== overreach.revision
  )
    failures++
  // A fragment that omits context and a stale quote both fail before inference.
  for (const excerpt of ["Keep raw conversation data private.", quote + "!"]) {
    try {
      await review("Verify the installation.", excerpt)
      failures++
    } catch (error) {
      if (!String(error).includes("Guide review unavailable")) throw error
    }
  }
  if ((await Bun.file(path).text()) !== quote + "\n") throw Error("Review changed the guide")
  if (failures) throw Error(failures + " unexpected hook responses")
} finally {
  await p.close()
}
