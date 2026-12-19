import { parseRule, serialize } from "../../../../../session/rules.ts"
import { exercise, preflight, report, separate, type Check } from "../../../regression/journeys.ts"
import { model } from "../../../incremental-plan.ts"
import { trial, enforcement } from "../journeys.ts"
import { baseline, graph, original, previous, scoring } from "./fixtures.ts"
import { fresh, frozen, type Pair } from "./verify.ts"
import { expand, all } from "./split.ts"

const data = await frozen("reports2.json", "cc8e14ddd285800eab43f05d198e5c1efb6854e63c88a3ac6abf9302f5bd84f5")
const set = (JSON.parse(data) as Pair[]).map((i) => trial(i.id, i.family, i.prompt, i.checks, i.reply))
// Control families repeat in the independent author's two sets.
// Keep all controls, report separately from the six new topic families.
separate(
  [...previous, ...fresh],
  set.filter((j) => j.steps[0]!.applies.length)
)
if (import.meta.main)
  console.log(
    "Repeated families",
    set.filter((j) => all.some((k) => k.family === j.family)).map((j) => j.id)
  )
const ids = [enforcement, "eval-prevention", "eval-repair"]
export const proposed = await Promise.all(
  ids.map(async (id) => parseRule(id, await Bun.file(import.meta.dir + "/proposed/" + id + ".md").text()))
)
const rules = [...baseline, ...proposed].sort((a, b) => (a.id < b.id ? -1 : 1))
const digest = new Bun.CryptoHasher("sha256").update(JSON.stringify(rules.map(serialize))).digest("hex")
if (digest !== "8e1a17bae0c052cdfe12077918a5ecc24465c76130d4069425bf473ad0a2dcb5") throw Error("Graph changed")
export const split = set.map(expand)
const prior = graph(original)
for (const errors of [
  await preflight(prior, [...previous, ...fresh, ...set], [enforcement]),
  await preflight(rules, [...all, ...split], ids.slice(1))
])
  if (errors.length) throw Error(errors.join("\n"))

if (import.meta.main) {
  const ask = await scoring("reserve")
  const before = await exercise(prior, set, ask, model)
  const after = await exercise(rules, split, ask, model)
  const comparable = (row: Check) => !ids.includes(row.key.split(" ")[2]!)
  console.log("Original")
  report(before)
  console.log("Paired host and peer outcomes")
  report(after.filter(comparable), before.filter(comparable))
  console.log("Split")
  if (!report(after)) process.exitCode = 1
}
