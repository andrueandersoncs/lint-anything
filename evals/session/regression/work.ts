// The suite checks the tracked work and runs the installed scenarios.
// The live checkout audit checks the same work plus installation drift.
import {releaseInventory} from "../release/readiness.ts"
const required = new Map([
  ["Desktop refinement","evals/session/release/verify.ts"],
  ["Autonomous refinement","evals/session/disputes/loop.ts"],
  ["Finding disputes","evals/session/disputes/run.ts"],
  ["Finding diagnosis","evals/session/conversion/diagnosis/native.ts"],
  ["Finding lookup","evals/session/conversion/lookup/peers.ts"],
  ["Finding interpretation","evals/session/conversion/findings/peers.ts"],
  ["Learning continuity","evals/session/conversion/commands/learning.ts"],
  ["Command migration","evals/session/conversion/commands/peers.ts"],
  ["Command execution","evals/session/conversion/commands/native.ts"],
  ["Command corrections","evals/session/conversion/commands/installed.ts"],
  ["Source coverage","evals/session/conversion/extract.ts"],
  ["Independent prompts","evals/session/conversion/contrast.ts"],
  ["Shared verification","evals/session/conversion/run.ts"],
  ["Native comparison","evals/session/conversion/native.ts"],
  ["Localized invalidation","evals/session/trace-intents.ts"],
  ["Enforcement continuity","evals/session/regression/delivery-gemini.ts"],
  ["Cross-turn reuse","evals/session/regression/delivery.ts"],
  ["Autonomous optimization","evals/session/regression/delivery.ts"],
  ["Tool verdicts","evals/session/regression/scopes.ts"],
  ["Holdout evidence","evals/session/regression/delivery.ts"],
  ["Reviewer outcomes","evals/session/regression/delivery.ts"],
  ["Cleanup","evals/session/regression/dogfood.ts"]
])
export async function outstanding() {
  const root = import.meta.dir+"/../../../"
  const source = await Bun.file(root+"WORK.md").text()
  const rows = source.split("\n").filter(line => /^\s*[-*] \[/.test(line))
  const open = rows.filter(line => !/^\s*[-*] \[x\] /i.test(line))
  await releaseInventory()
  if(!source.includes("](docs/release-readiness.md)")) open.push("Missing release inventory link")
  for (const [label,path] of required) {
    const items = rows.filter(row => row.includes("] "+label+" —"))
    if (items.length !== 1) open.push("Missing or duplicate delivery record for "+label)
    else if (!items[0]!.includes("]("+path+")") || !await Bun.file(root+path).exists())
      open.push("Missing verification for "+label)
  }
  const migration=source.split("\n").find(line=>line.startsWith("**Open migration work.**"))
  const hooks=source.split("\n").find(line=>line.startsWith("**Open hook evidence work.**"))
  if (hooks) console.log(hooks)
  if (migration) console.log(migration)
  else if (await Bun.file(root+"AGENTS.md").exists() || await Bun.file(root+"skills/lint-anything/SKILL.md").exists())
    open.push("Missing open migration record for static instructions")
  console.log("WORK.md ·",rows.length,"delivery records ·",open.length,"unresolved checks"+(migration?" · instruction migration open":""))
  for (const line of open) console.error(line)
  return open
}
if (import.meta.main && (await outstanding()).length) process.exitCode=1
