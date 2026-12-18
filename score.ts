#!/usr/bin/env bun
import { capture, trace } from "./timeline/trace.ts"
// The lint-anything skill's score script, bundled to skills/lint-anything/scripts/score.js. Scores a policy
// against the code labeled for it in .lint-anything/labels/<policy>.jsonl, from the project root:
//   bun score.js <policy>                  the policy in .lint-anything/rules/<policy>.md
//   bun score.js <policy> <candidate.md>   compare with a draft, or score the draft alone for a new rule
// Only items in labeled files are judged, by the decision model the CLI would ask; answers share the CLI's
// cache in .lint-anything/cache.
import { BunServices } from "@effect/platform-bun"
import { Console, Effect, FileSystem, Layer, Runtime, Schema } from "effect"
import { DecisionModel, sumUsage } from "./src/decision-model.ts"
import { parsePolicy, type Policy } from "./src/policy.ts"
import {
  auprc,
  auroc,
  bootstrapInterval,
  caught,
  cliThresholds,
  falseAlarms,
  type Label,
  type LabelRecord,
  loadLabels,
  pairedInterval,
  type PolicyScore,
  quality,
  type Scored,
  scorePolicy,
  type Split,
  targetKey,
  verdict,
  violationPrecision
} from "./src/score.ts"

const rulesDirectory = ".lint-anything/rules"
const cacheDirectory = ".lint-anything/cache"
const usage = "usage: bun score.js <policy> [candidate.md]   (from the project root)"

class UsageError extends Schema.TaggedError<UsageError>()("UsageError", { message: Schema.String }) {
  override readonly [Runtime.errorExitCode] = 2
}

const fixed = (value: number) => (Number.isNaN(value) ? "–" : value.toFixed(3))
const percent = (value: number) => (Number.isNaN(value) ? "–" : `${(value * 100).toFixed(0)}%`)
const signed = (value: number) => (Number.isNaN(value) ? "–" : `${value >= 0 ? "+" : ""}${value.toFixed(3)}`)
const interval = ([low, high]: readonly [number, number], format: (value: number) => string) => `[${format(low)}, ${format(high)}]`
const count = (cases: ReadonlyArray<Scored<unknown>>, label: Label) => cases.filter((scored) => scored.label === label).length
const ofSplit = <A extends Scored<LabelRecord>>(cases: ReadonlyArray<A>, split: Split) => cases.filter((scored) => scored.subject.split === split)
const splits: ReadonlyArray<Split> = ["dev", "test"]

const itemsOfSplit = (scored: PolicyScore, split: Split) => {
  const keys = new Set(ofSplit(scored.targets, split).map((target) => target.group))
  return scored.items.filter((item) => keys.has(item.group) && item.label !== "ambiguous")
}

const table = (scored: PolicyScore) => {
  const rows = [
    "| split | labels (violates / complies / ambiguous) | violations reached | compliant targets selected | AUROC [95%] | caught | surfaced | false alarms | item PR-AUC | item prec(V) | ambiguous → review | too large |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|"
  ]
  for (const split of splits) {
    const cases = ofSplit(scored.targets, split)
    const items = itemsOfSplit(scored, split)
    const selected = new Set(items.map((item) => item.group))
    const clean = cases.filter((target) => target.label === "complies")
    const q = quality(cases, cliThresholds)
    const { reached, total } = scored.reach[split]
    rows.push(`| ${split} | ${count(cases, "violates")} / ${clean.length} / ${count(cases, "ambiguous")} | ${reached}/${total} | ` +
      `${clean.filter((target) => selected.has(target.group)).length}/${clean.length} | ` +
      `${fixed(q.auroc)} ${interval(bootstrapInterval(cases, auroc), fixed)} | ${percent(q.caught)} | ${percent(q.surfaced)} | ` +
      `${percent(q.falseAlarms)} | ${fixed(auprc(items))} | ${percent(violationPrecision(items, cliThresholds))} | ` +
      `${percent(q.ambiguousToReview)} | ${q.inconclusive} |`)
  }
  return rows.join("\n")
}

const points = (value: number) => (Number.isNaN(value) ? "–" : `${value >= 0 ? "+" : ""}${(value * 100).toFixed(0)} pts`)

const comparison = (current: PolicyScore, candidate: PolicyScore) => {
  const rows = [
    "| split | AUROC | caught | false alarms |",
    "|---|---|---|---|"
  ]
  for (const split of splits) {
    const [before, after] = [ofSplit(current.targets, split), ofSplit(candidate.targets, split)]
    const delta = (metric: (cases: ReadonlyArray<Scored<unknown>>) => number, format: (value: number) => string) => {
      const range = pairedInterval(before, after, metric)
      const noise = range[0] <= 0 && 0 <= range[1] ? ", within noise" : ""
      return `${format(metric(after) - metric(before))} ${interval(range, format)}${noise}`
    }
    rows.push(`| ${split} | ${delta(auroc, signed)} | ${delta(caught, points)} | ${delta(falseAlarms, points)} |`)
  }
  return rows.join("\n")
}

/** Dev targets the policy gets wrong at the CLI's cut-offs, and violations no item reaches. Test stays hidden. */
const devMistakes = (scored: PolicyScore) => {
  const lines: Array<string> = []
  const dev = ofSplit(scored.targets, "dev")
  const itemsOf = (record: LabelRecord) => scored.items.filter((item) => item.group === targetKey(record))
  for (const target of dev) {
    const got = target.score === null ? "too large" : verdict(target.score, cliThresholds)
    const score = target.score === null ? "–" : target.score.toFixed(2)
    const record = target.subject
    const where = targetKey(record)
    if (target.label === "violates") {
      const items = itemsOf(record).map(({ subject }) => subject)
      const unreached = (record.lines ?? []).filter(([start, end]) =>
        !items.some((item) => item.lines === undefined || (item.lines[0] <= end && start <= item.lines[1])))
      if (unreached.length > 0) lines.push(`- ${where}: violation at ${unreached.map(([s, e]) => `${s}-${e}`).join(", ")} is in no item`)
      if (got !== "violation") lines.push(`- ${where}: violates, got ${got} (${score})`)
    } else if (target.label === "complies" && itemsOf(record).length === 0) {
      lines.push(`- ${where}: no items selected, cannot verify a pass`)
    } else if (target.label === "complies" && got !== "pass") {
      const worst = itemsOf(record).toSorted((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
      const at = worst?.subject.lines === undefined ? "" : ` at ${worst.subject.lines[0]}-${worst.subject.lines[1]}`
      lines.push(`- ${where}: complies, got ${got} (${score}${at})`)
    } else if (target.label === "ambiguous" && got !== "review") {
      lines.push(`- ${where}: ambiguous, got ${got} (${score})`)
    }
  }
  return lines.length === 0 ? "none" : lines.join("\n")
}

const program = Effect.gen(function*() {
  const [name, candidatePath, ...extra] = Bun.argv.slice(2)
  if (name === undefined || name.startsWith("-") || extra.length > 0) return yield* new UsageError({ message: usage })
  const fs = yield* FileSystem.FileSystem
  const read = (path: string) => fs.readFileString(path).pipe(Effect.mapError(() => new UsageError({ message: `cannot read ${path}` })))
  trace("lifecycle", { family:"artifact", action:"score", rule:name })
  const activePath = `${rulesDirectory}/${name}.md`
  const draftOnly = candidatePath !== undefined && !(yield* fs.exists(activePath))
  const basePath = draftOnly ? candidatePath : activePath
  const current = yield* parsePolicy(name, yield* read(basePath))
  const candidate: Policy | undefined = candidatePath === undefined || draftOnly
    ? undefined
    : yield* parsePolicy(`${name} (candidate)`, yield* read(candidatePath))
  const labels = yield* loadLabels(name)
  const model = yield* DecisionModel
  const [base, other] = yield* Effect.all([
    scorePolicy(current, labels),
    candidate === undefined ? Effect.succeed(undefined) : scorePolicy(candidate, labels)
  ], { concurrency: 2 })
  const total = (split: Split) => labels.filter((record) => record.split === split).length
  yield* Console.log(`${name}: ${labels.length} labeled targets (dev ${total("dev")}, test ${total("test")}); verdicts at the CLI's cut-offs ` +
    `${cliThresholds.floor} / ${cliThresholds.threshold}; a target scores its highest item (0 without items); intervals are 95% bootstraps over targets.\n`)
  yield* Console.log(`${draftOnly ? "candidate" : "current"} (${basePath})\n${table(base)}\n`)
  if (other !== undefined) {
    yield* Console.log(`candidate (${candidatePath})\n${table(other)}\n`)
    yield* Console.log(`candidate − current, paired over the same targets\n${comparison(base, other)}\n`)
    yield* Console.log("Decide on test; tune on dev.\n")
  }
  yield* Console.log(`dev mistakes (${candidatePath === undefined ? "current" : "candidate"}; test is held out)\n${devMistakes(other ?? base)}\n`)
  const spent = sumUsage((yield* model.stats).values())
  const price = model.target.inputTokenPrice
  yield* Console.log(`cost: ${spent.requests} requests, ${spent.cached} answers from the cache, ${spent.inputTokens} input tokens, ` +
    (price === undefined ? `price unknown for ${model.target.name}` : `$${(spent.inputTokens * price).toFixed(4)}`))
})

await capture("score", () => program.pipe(
  Effect.provide(Layer.mergeAll(DecisionModel.layer(cacheDirectory), BunServices.layer)),
  Effect.catch((error) =>
    Console.error(`error: ${"message" in error ? error.message : String(error)}`).pipe(Effect.andThen(Effect.sync(() => (process.exitCode = 2))))
  ),
  Effect.runPromise
))
