import { eligibility } from "../../eligibility.ts"
import { hash } from "../../../../../session/rules.ts"
import { model, url } from "../../../incremental-plan.ts"
import { recorded, live, save } from "../../decision.ts"
import { corpus } from "../install.ts"
import { preparation } from "../next/native-diagnosis-graph.ts"
import { evaluate, type Case } from "../routing.ts"
import { narrow } from "./graph.ts"

const source = await Bun.file(import.meta.dir + "/handoff.json").text()
if (
  new Bun.CryptoHasher("sha256").update(source).digest("hex") !==
  "73c4e652b53640da915bb6b27b521feed5aa608c458f3a529f021937a93175e4"
)
  throw Error("Changed transfer set")
const cases: Case[] = JSON.parse(source)
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const old = await Bun.file(import.meta.dir + "/../unseen-scores.json").json()
const ask = await recorded("progressive/first/transfer-scores")
const results = []
for (const [name, rules] of [
  ["original", await corpus()],
  ["preparation", await preparation()],
  ["narrow", narrow(await preparation())],
] as const) {
  const data = await evaluate(cases, rules, (evidence, questions) => {
    const existing = old[hash(JSON.stringify({ model, url, evidence, questions }))]
    return existing ? Promise.resolve(existing.scores) : ask(evidence, questions)
  })
  const positives = data.rows.filter((_, i) => cases[i]!.required.length)
  const noisy = data.rows.filter((r, i) => !cases[i]!.required.length && r.sent.length)
  const clean = positives.filter((r) => !r.missing.length && !r.extras.length).length
  const losses: string[] = []
  const earlier = results[0]
  if (earlier)
    for (const [i, row] of data.rows.entries()) {
      const prior = earlier.data.rows[i]!
      for (const k of ["missing", "extras"] as const)
        for (const id of row[k]) if (!prior[k].includes(id)) losses.push(row.id + " " + k + " " + id)
    }
  const stats = {
    name,
    required: positives.length,
    covered: positives.filter((r) => !r.missing.length).length,
    clean,
    extras: positives.flatMap((r) => r.extras).length,
    noisy: noisy.map((r) => r.id),
    losses,
  }
  console.log(stats)
  results.push({ stats, data })
}
const file = import.meta.dir + "/transfer.json"
if (live && !(await Bun.file(file).exists())) save(file, results)
else if (!Bun.deepEquals(await Bun.file(file).json(), results)) throw Error("Transfer results changed")
eligibility(
  "First-turn transfer",
  results.slice(1).some(({ stats: s }) => !s.losses.length && !s.noisy.length && s.clean === s.required)
)
