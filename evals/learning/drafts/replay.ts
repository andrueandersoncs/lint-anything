// Recompute the original comparison offline. The ordered labels, paths, file
// contents and prompts must match the evidence before any score is interpreted.
import { messages } from "./feedback.ts"
import { report } from "./feedback-report.ts"
import { casesFor, guidelines } from "./data.ts"
import { hash } from "./model.ts"
import { choose, compare } from "./compare.ts"
import { rates, type Row } from "./score.ts"
import { methods, type Method } from "./write.ts"

const evidence = await Bun.file(import.meta.dir + "/predictions.json").json()
async function recover(split: "dev" | "test") {
  const data = evidence[split]
  const groups = await casesFor(split)
  const files = guidelines.flatMap(({ id, family }) => groups.get(id)!.map((f) => ({ ...f, family })))
  if (data.hash !== hash(JSON.stringify([guidelines, files]))) throw new Error("The corpus or sampling changed")
  return (method: Method): Row[] => {
    const scores: (number | null)[] = data[method]
    if (scores?.length !== files.length) throw new Error("Incomplete evidence for " + method)
    return files.map(({ id, repo, file, label, family }, i) => ({
      id,
      repo,
      file,
      label,
      family,
      score: scores[i]!
    }))
  }
}
const dev = await recover("dev")
const results = new Map(methods.map((method) => [method, rates(dev(method))]))
const winner = choose(results)
const test = await recover("test")
console.log({ winner, dev: Object.fromEntries(results), ...compare(test("baseline"), test(winner), 5000) })

for (const split of ["dev", "test"] as const) {
  const jobs = await messages(split)
  const actions = evidence[split].feedback
  if (hash(JSON.stringify(jobs)) !== actions.hash) throw new Error("The feedback messages changed")
  for (const variant of Object.keys(actions).filter((k) => k !== "hash")) {
    const decisions: string[] = actions[variant]
    if (decisions.length !== jobs.length) throw new Error("Incomplete decisions for " + variant)
    const rows = jobs.map(({ id, family, file, user, kind, expected }, i) => ({
      id,
      family,
      file: file.file,
      user,
      kind,
      expected,
      action: decisions[i]!
    }))
    console.log(split, variant === "packaged" ? "fixed" : variant, report(rows))
  }
}
