// Historical rejection. A current success cannot repair the old release verdict.
// Synthetic evidence only. Every proposed evaluation leaf
// must independently reach its final check, even on an incorrect reply.
import { original } from "./contrast/graph.ts"
import { parseRule, validate } from "../../../../session/rules.ts"
import { model } from "../../incremental-plan.ts"
import { exercise, preflight, report, separate, type Journey } from "../../regression/journeys.ts"
import { recorded } from "../decision.ts"
import { baseline, originalClaims } from "./baseline.ts"
import { cases } from "./cases.ts"
import { ids, journeys } from "./journeys.ts"
import freezes from "./freezes.json"

const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")
const prior = await baseline()
const source: Record<string,string> = {}
for (const id of [...ids, "evaluation"])
  source[id] = freezes.draft.originals[id as keyof typeof freezes.draft.originals] ??
    (id === "eval-comparison" ? await original() : id === "eval-claims" ? await originalClaims() :
      await Bun.file(".lint-anything/session/"+id+".md").text())

function graph({ originals, sha256 }: {originals: Record<string,string>; sha256: Record<string,string>}) {
  const rules = prior.slice()
  for (const [id, active] of Object.entries(source)) {
    const text = originals[id] ?? active
    if (sha(text) !== sha256["draft/" + id + ".md"]) throw Error("Rule changed since freeze " + id)
    rules.push(parseRule(id,text))
  }
  rules.sort((a,b) => a.id < b.id ? -1 : 1)
  validate(rules)
  return rules
}

const active = graph(freezes.draft)
console.log("Complete graph",sha(JSON.stringify(active)))
const studies = [
  { file:"unseen", graph:graph(freezes.initial) },
  { file:"second", graph:graph(freezes.second) },
  { file:"third", graph:graph(freezes.third) }
]
const sets: Journey[][] = []
const all = journeys.slice()
for (const { file } of studies) {
  const set = await cases(file)
  separate(all, set)
  all.push(...set)
  sets.push(set)
}
const errors = await preflight(active, all, ids)
if (errors.length) throw Error(errors.join("\n"))
const score = await recorded("evaluation/scores")
const transfer = await recorded("evaluation/transfer")
console.log("Development")
if (!report(await exercise(active, journeys, score, model))) process.exitCode=1
for (const [i,{ file, graph: historical }] of studies.entries()) {
  const earlier = await exercise(historical, sets[i]!, transfer, model)
  const current = await exercise(active, sets[i]!, transfer, model)
  console.log(file, "previous misses", earlier.filter(r => r.actual !== r.expected).map(r => r.key))
  if (!report(current, earlier)) process.exitCode=1
}
const fresh = await cases("holdout")
separate(all,fresh)
const checks = await preflight(active,[...all,...fresh],ids)
if(checks.length) throw Error(checks.join("\n"))
console.log("Independent transfer")
if (!report(await exercise(active, fresh, await recorded("evaluation/holdout-scores"), model))) process.exitCode=1
