import { makeClient, model } from "../../client.ts"
import { productionPlan } from "../../selected.ts"
import { defaultThreshold, reviewFloor, verdictOf } from "../../../src/lint.ts"
import type { Policy } from "../../../src/policy.ts"
import { casesFor, guidelines, output } from "./data.ts"
import type { Method, writeDrafts } from "./write.ts"
import { hash } from "./model.ts"

export type Snapshot = Awaited<ReturnType<typeof writeDrafts>>
export type Row = {
  id: string
  family: string
  repo: string
  file: string
  label: "violates" | "complies"
  score: number | null
}

export async function score(snapshot: Snapshot, method: Method, split: "dev" | "test") {
  if (model.model !== "clef" || process.env.LINT_ANYTHING_ENDPOINT) throw new Error("Use Clef on Workers AI")
  const ask = makeClient(8)
  const groups = await casesFor(split)
  let tokens = 0
  let calls = 0
  let cached = 0
  const rows = (
    await Promise.all(
      guidelines.map(async ({ id, family, prompt }) => {
        const entry = snapshot.drafts.find((d) => d.method === method && d.id === id)
        if (!entry || entry.promptHash !== hash(prompt)) throw new Error("Instruction mismatch for " + id)
        const { draft } = entry
        // Whole files in every arm. Never execute a generated selector or expose gold to a model.
        const policy: Policy = {
          name: id,
          select: "",
          body: draft.rule,
          criteria: { true: draft.violation, false: draft.allowed }
        }
        const files = groups.get(id)!
        const items = files.map((f) => ({ id: f.file, text: "File: " + f.path + "\n" + f.source }))
        const scores = new Map<number, number | null>()
        // Fixed chunks keep the other files in a request identical across methods.
        for (let offset = 0; offset < items.length; offset += 4) {
          const batch = items.slice(offset, offset + 4)
          const plan = productionPlan(policy, batch)
          if (plan.oversized.length || plan.requests.length !== 1) throw new Error("Batch too large for " + id)
          const request = plan.requests[0]!
          const reply = await ask(request.body)
          calls++
          if (reply.cached) cached++
          tokens += reply.inputTokens
          for (const q of request.questions) {
            const answer = reply.answers.get(q.id)
            if (answer === undefined) throw new Error("Missing answer")
            scores.set(offset + q.index, answer === "declined" ? null : answer)
          }
        }
        return files.map(({ id, repo, file, label }, i): Row => ({
          id,
          family,
          repo,
          file,
          label,
          score: scores.get(i) ?? null
        }))
      })
    )
  ).flat()
  const summary = { method, split, model: model.name, calls, cached, tokens }
  console.log(summary, rates(rows))
  await Bun.write(`${output}/${split}-${method}.json`, JSON.stringify({ ...summary, rows }, null, 2))
  return rows
}

export function rates(rows: readonly Row[]) {
  let positives = 0,
    caught = 0,
    passed = 0,
    reviews = 0,
    missing = 0
  for (const row of rows) {
    const verdict = row.score === null ? "inconclusive" : verdictOf(row.score, reviewFloor, defaultThreshold)
    if (row.label === "violates") {
      positives++
      if (verdict === "violation") caught++
    } else if (verdict === "pass") passed++
    if (verdict === "review") reviews++
    if (verdict === "inconclusive") missing++
  }
  const negatives = rows.length - positives
  const recall = caught / positives
  const allowed = passed / negatives
  return { positives, negatives, caught, passed, reviews, missing, recall, allowed, balanced: (recall + allowed) / 2 }
}
