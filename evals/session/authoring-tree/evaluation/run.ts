// Check the working graph. The rejected alternative has a separate report.
// Public synthetic conversations and recorded Gemini decisions only.
import { loadRules } from "../../../../session/rules.ts"
import { review as recorded } from "./contrast/graph.ts"
import { exercise, preflight, report, separate } from "../../regression/journeys.ts"
import { model } from "../../incremental-plan.ts"
import { comparison, claims, journeys } from "./journeys.ts"
import { cases, withoutEnforcement } from "./cases.ts"
import { baseline } from "./baseline.ts"
import freezes from "./freezes.json"

const rules = await loadRules()
const prior = await baseline()
if (rules.length !== prior.length + 3) throw Error("Expand the evaluation labels for the changed graph")
const dev = await Bun.file(import.meta.dir + "/journeys.ts").text()
if (new Bun.CryptoHasher("sha256").update(dev).digest("hex") !== freezes.reduced.sha256["journeys.ts"])
  throw Error("Changed development scenarios or labels")
const digest = new Bun.CryptoHasher("sha256").update(JSON.stringify(rules)).digest("hex")
console.log("Working session rules",digest)

const development = journeys.map(withoutEnforcement)
for (const file of ["unseen", "second", "third", "holdout"]) {
  const set = (await cases(file)).map(withoutEnforcement)
  separate(development, set)
  development.push(...set)
}
const fresh = await cases("confirmation")
separate(development, fresh)
const errors = await preflight(rules, [...development, ...fresh], [claims, comparison])
if (errors.length) throw Error(errors.join("\n"))

for (const [i, set] of [development, fresh].entries()) {
  const ask = await recorded(i ? "evaluation/confirmation-scores" : "evaluation/reduced")
  const original = await exercise(prior, set, ask, model)
  const active = await exercise(rules, set, ask, model)
  const isPeer = (row: {key:string}) => / (history-|rule-)/.test(row.key)
  const peers = new Map(original.filter(isPeer).map(row => [row.key, row]))
  const current = active.filter(isPeer)
  if (peers.size !== current.length) throw Error("Missing peer checks")
  console.log(i ? "Fresh confirmation" : "Development", set.length)
  const unchanged = new Set<string>()
  for (const row of current) {
    const old = peers.get(row.key)
    if (!old || row.input !== old.input || row.expected !== old.expected) throw Error("Unpaired " + row.key)
    if (row.actual === old.actual && (
        row.actual === "unknown" && row.expected === false ||
        row.actual === "inconclusive" && row.expected === "inapplicable")) {
      console.log("Unchanged abstention", row.key)
      unchanged.add(row.key)
    }
  }
  const paired = current.filter(row => !unchanged.has(row.key))
  if (!report(paired, paired.map(row => peers.get(row.key)!))) process.exitCode=1
  if (!report(active.filter(row => !isPeer(row)))) process.exitCode=1
}

await import("./peers.ts")

// Recheck original annotation failures and all later contrast panels.
await import("./contrast/run.ts")
await import("./contrast/preservation.ts")
