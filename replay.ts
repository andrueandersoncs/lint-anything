#!/usr/bin/env bun
// Exercise a draft on the correction and its boundary cases.
// Each revision gets an isolated checkout of one file, even when paths repeat.
import { readCases, targetLabel, targets, type ReplayCase } from "./learning/examples.ts"
import { capture, trace } from "./timeline/trace.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect } from "effect"
import { DecisionModel } from "./src/decision-model.ts"
import type { Item } from "./src/item.ts"
import { decide, defaultThreshold, judge } from "./src/lint.ts"
import { parsePolicy } from "./src/policy.ts"

async function replay() {
  const [candidate, ...files] = Bun.argv.slice(2)
  if (!candidate || !files.length) throw new Error("usage: bun replay.js <candidate.md> <example.json> [more.json ...]")
  const policy = await Effect.runPromise(parsePolicy(candidate, await Bun.file(candidate).text()))
  trace("lifecycle", { family:"artifact", action:"replay", rule:policy.name })
  const suites = await Promise.all(files.map(readCases))
  const directory = await mkdtemp(join(tmpdir(), "lint-anything-"))
  try {
    // Validate coverage everywhere before spending any requests. Never count an
    // unselected negative as a pass or show the model a case's expected answer.
    const checks: Array<ReplayCase & { items: ReadonlyArray<Item> }> = []
    for (const [i, suite] of suites.entries()) {
      for (const example of suite) {
        const name = files.length === 1 ? example.name : `${files[i]} (${example.name})`
        const items = await targets(policy, join(directory, String(checks.length)), { ...example, name })
        if (!items.length) throw new Error(`selector missed ${targetLabel(example)} in ${name} (${example.item ? "need a unique text item without a file range" : "need path and lines"})`)
        checks.push({ ...example, name, items })
      }
    }
    let caught = 0, passed = 0
    await Effect.runPromise(Effect.gen(function*() {
      // Keep revisions in separate requests as they would be in separate runs.
      for (const example of checks) {
        const { name, expect, items } = example
        const answers = yield* judge(policy, items)
        const verdicts = decide(policy, items, answers, defaultThreshold).map((finding) => finding.verdict)
        const ok = expect === "violation" ? verdicts.includes("violation") : verdicts.every((v) => v === "pass")
        console.log(`${name}  ${targetLabel(example)}  ${verdicts.join(", ")}${ok ? "" : `  expected ${expect}`}`)
        if (ok && expect === "violation") caught++
        if (ok && expect === "pass") passed++
      }
    }).pipe(Effect.provide(DecisionModel.layer(".lint-anything/cache"))))
    const violations = checks.filter((c) => c.expect === "violation").length
    if (checks.length > 2) {
      console.log(`Caught ${caught}/${violations} violations. Passed ${passed}/${checks.length - violations} allowed cases.`)
    }
    if (caught + passed !== checks.length) {
      console.error("Some verdicts disagree with the examples. Keep the policy as a draft.")
      process.exitCode = 1
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

await capture("replay", replay).catch((error) => {
  console.error("error:", error.message)
  process.exitCode = 2
})
