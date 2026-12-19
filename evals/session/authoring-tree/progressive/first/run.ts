import { eligibility } from "../../eligibility.ts"
import { hash } from "../../../../../session/rules.ts"
import { model, url } from "../../../incremental-plan.ts"
import { live, recorded, save } from "../../decision.ts"
import { corpus } from "../install.ts"
import { candidate } from "../next/graph.ts"
import { revision } from "../next/revision.ts"
import { preparation } from "../next/native-diagnosis-graph.ts"
import { evaluate, prompts, summarize } from "../routing.ts"
import { narrow, revise } from "./graph.ts"

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const liveAsk = await recorded("progressive/first/scores")
const path = (name: string) => import.meta.dir + "/" + name + ".json"
const failed = new Set<string>()
for (const fresh of [true, false]) {
  const group = fresh ? "unseen" : "development"
  const cases = await prompts(fresh)
  const old = await Bun.file(path("../" + group + "-scores")).json()
  const ask: typeof liveAsk = (evidence, questions) => {
    const cached = old[hash(JSON.stringify({ model, url, evidence, questions }))]
    return cached ? Promise.resolve(cached.scores) : liveAsk(evidence, questions)
  }
  const prior = await evaluate(cases, await corpus(), ask)
  if (!Bun.deepEquals(prior, await Bun.file(path("../" + group + "-candidate")).json())) throw Error("Changed baseline")
  for (const [name, rules] of [
    ["first", revise(await candidate())],
    ["next", await revision()],
    ["narrow", narrow(await revision())],
    ["preparation", await preparation()],
    ["preparation-narrow", narrow(await preparation())],
  ] as const) {
    const data = await evaluate(cases, rules, ask)
    const file = path(name === "first" ? group : name + "-" + group)
    if (live && !(await Bun.file(file).exists())) save(file, data)
    else if (!Bun.deepEquals(data, await Bun.file(file).json())) throw Error("Routing changed " + file)
    const losses: string[] = [],
      gains: string[] = []
    for (const [i, row] of data.rows.entries()) {
      const before = prior.rows[i]!
      if (before.id !== row.id) throw Error("Pair mismatch")
      for (const outcome of ["missing", "extras"] as const) {
        if (!fresh && i >= 60 && outcome === "extras") continue
        for (const id of row[outcome]) if (!before[outcome].includes(id)) losses.push(row.id + " " + outcome + " " + id)
        for (const id of before[outcome]) if (!row[outcome].includes(id)) gains.push(row.id + " " + outcome + " " + id)
      }
    }
    if (losses.length || data.rows.some((r, i) => r.missing.length || ((fresh || i < 60) && r.extras.length)))
      failed.add(name)
    console.log(group, name, { losses, gains })
    summarize(group, name, cases, data)
  }
}

eligibility("First-turn preparation", !failed.has("preparation"))
