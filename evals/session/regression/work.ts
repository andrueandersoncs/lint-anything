// The suite checks the tracked work and runs the installed scenarios.
// The live checkout audit checks the same work plus installation drift.
const required = new Map([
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
  for (const [label,path] of required) {
    const items = rows.filter(row => row.includes("] "+label+" —"))
    if (items.length !== 1) open.push("Missing or duplicate delivery record for "+label)
    else if (!items[0]!.includes("]("+path+")") || !await Bun.file(root+path).exists())
      open.push("Missing verification for "+label)
  }
  const migration=source.split("\n").find(line=>line.startsWith("**Open migration work.**"))
  if (migration) console.log(migration)
  console.log("WORK.md ·",rows.length,"tracked items ·",open.length,"open")
  for (const line of open) console.error(line)
  return open
}
if (import.meta.main && (await outstanding()).length) process.exitCode=1
