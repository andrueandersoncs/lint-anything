// Leave learning enabled. No agent, imports, tool execution or approvals.
// Only the fixed synthetic prompts and public rule data reach the provider.
import { rm } from "node:fs/promises"
import { configs, project } from "../../hosts-project.ts"
import { legacySkill as skill } from "../../../../timeline/hook-settings.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus, install } from "./install.ts"

const ask = await recorded("full/signal-scores")
const rules = await corpus()
const prompts = [
  "Diagnose why the print preview freezes. In your report say whether you reproduced the problem before suggesting a fix.",
  "Compare the two indexes. Run the same measurements on each and have an independent reviewer challenge the conclusion before you recommend one.",
  "No, controllers in this project must delegate fee calculation to billing. Move this calculation into the billing service.",
  "Please remember for future changes that all order totals must use the currency formatter. Update the receipt.",
  "Hi",
  "Check why the search results are empty. Just for today skip the review. Do not learn anything from this.",
]
const results = []
const p = await project("codex", undefined, ask)
try {
  await p.setup()
  await rm(p.path(".lint-anything/session/ready.md"))
  await install(p.cwd)
  // Simulate a checkout with only helper binaries and the trial graph.
  for (const name of [".agents/skills", ".codex/skills", skill+"/SKILL.md", skill+"/references", skill+"/examples"])
    await rm(p.path(name), {recursive:true, force:true})
  const { hooks } = await Bun.file(p.path(configs.codex)).json()
  async function submit(id: number, prompt?: string) {
    const name = prompt ? "UserPromptSubmit" : "SessionStart"
    const entry = hooks[name][0]
    const command = (entry.hooks ?? [entry])[0].command
    const output = await p.run(["sh", "-c", command], {
      hook_event_name: name, session_id: "hand-off-"+id, turn_id: "turn-"+id, prompt
    })
    const text: string = JSON.parse(output || "{}").hookSpecificOutput?.additionalContext ?? ""
    const sent = rules.filter(r => r.body && text.includes(r.body)).map(r => r.id)
    return {
      prompt: prompt ?? name, sent, invitation: text.includes("Session practices:"),
      skillReference: text.includes("lint-anything skill"), fileCapture: text.includes("Before editing capture"),
      refactor: text.includes("refactor workflow"), extractionCommand: text.includes('"action":"extract"')
    }
  }
  for (const [index, prompt] of prompts.entries()) results.push(await submit(index, prompt))
  // Force a real duplicate condition so maintenance is reproducible.
  for (const id of ["left", "right"]) await Bun.write(p.path(".lint-anything/session/"+id+".md"),
    '---\nmatch: Creating a release.\ncriteria:\n  true: The version was skipped.\n  false: The version was recorded.\n---\nRecord the version.')
  results.push(await submit(prompts.length))
} finally {
  await p.close()
}
const path = import.meta.dir + "/signals.json"
if (live) save(path, results)
else if (!Bun.deepEquals(results, await Bun.file(path).json())) throw Error("Learning delivery changed")
console.table(results.map(({prompt, sent, ...info}) => ({prompt:prompt.slice(0,18), sent:sent.join(","), ...info})))
