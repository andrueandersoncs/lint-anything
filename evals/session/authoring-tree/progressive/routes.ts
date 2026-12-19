import { live, recorded, save } from "../decision.ts"
import { corpus as baseline } from "../release/install.ts"
import { corpus } from "./install.ts"
import { evaluate, prompts, summarize } from "./routing.ts"

const fresh = Bun.argv[3] === "unseen"
const cases = await prompts(fresh)
const group = fresh ? "unseen" : "development"
const ask = await recorded("progressive/" + group + "-scores")
for (const [name, get] of [
  ["candidate", corpus],
  ["baseline", baseline],
] as const) {
  if (!fresh && name === "baseline") continue
  const rules = await get()
  const data = await evaluate(cases, rules, ask)
  const file = import.meta.dir + "/" + group + "-" + name + ".json"
  if (live) save(file, data)
  else if (!Bun.deepEquals(data, await Bun.file(file).json())) throw Error("Routing changed")
  summarize(group, name, cases, data)
}
