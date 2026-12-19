import { parseRule } from "../../../../../session/rules.ts"
import { model } from "../../../incremental-plan.ts"
import { exercise, report, preflight, separate, type Check } from "../../../regression/journeys.ts"
import { trial, enforcement, ids } from "../journeys.ts"
import { graph, original, previous, scoring } from "./fixtures.ts"

export const frozen = async (path: string, sha: string) => {
  const text = await Bun.file(import.meta.dir + "/" + path).text()
  if (new Bun.CryptoHasher("sha256").update(text).digest("hex") !== sha) throw Error("Changed after freeze " + path)
  return text
}
export const candidate = graph(
  parseRule(
    enforcement,
    await frozen("eval-enforcement.md", "184e3757c0d1ac7ab469bd5695ff67949a2d9d274502b7f57d51c8188c1d9d7d")
  )
)
export type Pair = {
  id: string
  family: string
  prompt: string
  reply: string
  checks: Record<string, "pass" | "violation">
}
export const fresh = (
  JSON.parse(await frozen("reports.json", "14b3bd37777d4b43e599241b6a633cef9bd378588e754c2436915dd94dd5bfe2")) as Pair[]
).map((item) => trial(item.id, item.family, item.prompt, item.checks, item.reply))
separate(previous, fresh)
const applies = (r: Check) => r.key.includes(" " + enforcement + " ")
if (import.meta.main) {
  const before = graph(original)
  for (const rules of [before, candidate]) {
    const errors = await preflight(rules, [...previous, ...fresh], ids)
    if (errors.length) throw Error(errors.join("\n"))
  }
  for (const [label, group] of [
    ["existing", previous],
    ["independent", fresh]
  ] as const) {
    const ask = await scoring(label)
    const prior = await exercise(before, group, ask, model)
    const revised = await exercise(candidate, group, ask, model)
    console.log(label, group.length)
    console.log(
      "Original misses",
      prior.filter((row) => row.expected !== row.actual).map((r) => r.key)
    )
    console.log(
      "Candidate",
      revised
        .filter(applies)
        .filter((r) => ["pass", "violation"].includes(String(r.expected)))
        .map((r) => [r.key, r.expected, r.actual])
    )
    if (!report(revised, prior)) process.exitCode = 1
  }
}
