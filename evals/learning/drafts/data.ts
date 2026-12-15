import { loadCorpus, loadWordings, ruleText, type Split } from "../../corpus.ts"
import { hash } from "./model.ts"

export const output = "evals/results/learning/drafts"
export const guidelines = [...(await loadWordings())]
  .flatMap(([set, policies]) =>
    policies.map((policy) => ({
      id: set + "/" + policy.name,
      set,
      family: policy.name,
      prompt: ruleText(policy).trim()
    }))
  )
  .sort((a, b) => a.id.localeCompare(b.id))

type Example = {
  id: string
  repo: string
  file: string
  path: string
  source: string
  label: "violates" | "complies"
}

export async function casesFor(split: Split) {
  const { files } = await loadCorpus()
  const real = files.filter((f) => f.origin === "real")
  const dev = real.filter((f) => f.split === "dev")
  const repos = new Set(dev.map((f) => f.upstream!.repo))
  const sources = new Set(dev.map((f) => hash(f.source)))
  const eligible = real.filter(
    (f) =>
      f.split === split &&
      f.source.length <= 12000 &&
      (split === "dev" || (!repos.has(f.upstream!.repo) && !sources.has(hash(f.source))))
  )
  const groups = new Map<string, Example[]>()
  for (const { id, set, family } of guidelines) {
    const cases: Example[] = []
    const seen = new Set<string>()
    const ranked = eligible
      .map((file) => ({ file, rank: hash(id + "/" + file.id) }))
      .sort((a, b) => a.rank.localeCompare(b.rank))
    const limit = split === "dev" ? 8 : 24
    const counts = { violates: 0, complies: 0 }
    for (const { file } of ranked) {
      const label = file.wordings?.[set]?.[family]?.label
      if (label !== "violates" && label !== "complies") continue
      const key = hash(file.source)
      if (counts[label] >= limit || seen.has(key)) continue
      seen.add(key)
      counts[label]++
      cases.push({
        id: id + "/" + file.id,
        repo: file.upstream!.repo,
        file: file.id,
        path: file.path,
        source: file.source,
        label
      })
    }
    groups.set(id, cases)
  }
  return groups
}
