// No provider access. Rebuild the two trajectories and compare whole paired sessions.
import { arms, orders, profiles, random, sample, studyName, type Arm } from "./incremental-plan.ts"
import { trial, type Row } from "./incremental-trial.ts"

const study = studyName(Bun.argv[2])
if (study === "controls" || study === "regression") throw Error("Use incremental-regressions.ts for development checks")
const pairs = await sample(study)
const data = await trial("replay", study)
if (!data.finished || data.stopped || data.rows.length !== 4 * pairs.length) throw Error("Incomplete comparison")
const sum = (values: number[]) => values.reduce((a,b) => a+b, 0)
const rank = (sorted: number[], q: number) => sorted[Math.ceil(sorted.length*q)-1]!
const quantile = (values: number[], q: number) => rank(values.toSorted((a,b) => a-b), q)
const tokens = (row: Row) => sum(row.batches.map(b => b.tokens))
const instructions = (row: Row) => row.disclosed.length
const required = (row: Row) => pairs[row.index]!.expected.length
const recorded = pairs.map(pair => {
  function measured(arm: Arm) {
    const rows = data.rows.filter(r => r.index === pair.index && r.arm === arm)
    if (rows.length !== 2 || rows[0]!.prefix !== 0 || rows[1]!.prefix !== 1) throw Error("Unpaired observations")
    return {ms: rows.map(r => r.ms), tokens: sum(rows.map(tokens)),
      hits: sum(rows.map(r => required(r) - r.missing.length)), required: pair.expected.length * 2,
      passes: sum(rows.map(r => r.passes.length)), violations: sum(rows.map(r => r.violations.length)),
      guidance: sum(rows.map(instructions))}
  }
  return {...pair, D: measured("D"), E: measured("E")}
})
type Pair = typeof recorded[number]

function stats(group: Pair[], arm: Arm) {
  const ms = group.flatMap(p => p[arm].ms)
  const needed = sum(group.map(p => p[arm].required))
  return {
    ms: sum(ms), p95: quantile(ms, .95),
    cost: sum(group.map(p => p[arm].tokens)) / 1e4 / ms.length,
    recall: needed ? sum(group.map(p => p[arm].hits)) / needed : null,
    guidance: sum(group.map(p => p[arm].guidance)),
    passes: sum(group.map(p => p[arm].passes)), violations: sum(group.map(p => p[arm].violations))
  }
}
function compare(group: Pair[]) {
  const d = stats(group,"D"), e = stats(group,"E")
  return {
    reduction: 1-e.ms/d.ms, p95: e.p95-d.p95, cost: e.cost-d.cost,
    recall: e.recall === null || d.recall === null ? null : e.recall-d.recall,
    guidance: e.guidance-d.guidance, violations: e.violations-d.violations, passes: e.passes-d.passes
  }
}
const strata = profiles.flatMap(profile => orders.map(order =>
  recorded.filter(p => p.profile === profile && p.order === order)))
if (strata.some(g => g.length !== 8)) throw Error("Unbalanced sample")
const draw = random(71491)
const resamples = Array.from({length: 10000}, () =>
  compare(strata.flatMap(group => group.map(() => group[draw(group.length)]!))))
type Metric = keyof ReturnType<typeof compare>
const observed = compare(recorded)
function interval(k: Metric) {
  const values = resamples.map(d => d[k])
  if (values.some(v => v === null || !Number.isFinite(v))) throw Error("Undefined comparison")
  const sorted = (values as number[]).sort((a,b) => a-b)
  return [rank(sorted,.025), rank(sorted,.975)] as const
}
const missing = data.rows.filter(r => r.batches.some(b => b.unmetered || b.tokens <= 0 || b.scores.includes(null)))
const overtime = data.rows.filter(r => r.ms > 5000)
const errors = data.rows.filter(r => !r.exact)
const eligible = !missing.length && !overtime.length && !errors.length && interval("reduction")[0] >= .2 &&
  interval("p95")[1] <= 500 && interval("cost")[1] <= .01 && interval("recall")[0] >= 0 &&
  interval("guidance")[0] >= 0 && interval("violations")[1] <= 0 && interval("passes")[1] <= 0

const doc: string[] = []
const line = (s = "") => doc.push(s)
const pct = (x: number) => (100*x).toFixed(1) + "%"
const ms = (x: number) => x.toFixed(1)
const usd = (x: number) => x.toFixed(6)
function table(header: string[], rows: (string | number)[][]) {
  line("| " + header.join(" | ") + " |")
  line("| " + header.map(() => "---").join(" | ") + " |")
  for (const row of rows) line("| " + row.join(" | ") + " |")
  line()
}
const option = study === "initial" ? "" : " " + study
const suffix = study === "initial" ? "" : "-" + study
line(study === "confirm" ? "# Incremental matching with guidance at planning time" :
  study === "holdout" ? "# Incremental matching after revising the module conditions" : "# Incremental matching on 48 fresh domain pairs")
line()
line("AC 4.4 · Gemini Decision 2 · Bun " + data.bun + " · package 0.12.0 · base 3344cd8")
line()
line("**" + (eligible ? "The live comparison cleared every predeclared bound." :
  "The live comparison did not clear all predeclared bounds.") + "** Incremental evaluation reduced total assessment time by " +
  pct(observed.reduction) + " with a paired 95% interval of " + interval("reduction").map(pct).join(" to ") + ".")
line()
if (study === "confirm") {
  line("This [independent sample](incremental-confirm.ts) follows the [final protocol](incremental-confirmation.md). The [earlier comparisons](incremental-review.md) remain separate. Both arms ask whether a rule applies at planning time, before any edits.")
  line()
}
if (study === "holdout") {
  line("This [independent holdout](incremental-holdout.ts) follows the [revised protocol](incremental-revision.md). The [first study](incremental-report.md) remains separate. The new rules ask about the scope of requested module work. Twelve of the 32 applicable tasks use the verb that exposed earlier misses.")
  line()
}
line("The [protocol](incremental-protocol.md) fixes the workload, analysis and limits. Full traversal (D) and incremental traversal (E) ran once each per domain in balanced random order. All 1,000 leaves and every parent use prompt-only match evidence. A prompt is followed by a proposed file read. Both arms always check compatibility and compliance afresh. Timings cover assessment and provider wait, including request planning and measurement overhead. They exclude host startup, file I/O, unrelated learning and coding time.")
line()
line("## Paired decision")
line()
function metric(k: Metric, label: string, bound: string, format: (x:number)=>string = String) {
  return [label, format(observed[k]!), interval(k).map(format).join(" to "), bound]
}
table(["Metric", "Observed", "Paired 95% interval", "Required"], [
  metric("reduction","Time reduction","At least 20%",pct),
  metric("p95","Change in p95 across all prefixes (ms)","At most +500",ms),
  metric("cost","Change in USD per 1,000 events","At most +0.01",usd),
  metric("recall","Change in recall","No decrease",pct),
  metric("guidance","Change in instructions sent","No loss"),
  metric("violations","Additional violations","None"),
  metric("passes","Additional premature passes","None")
])
line("Time reduction uses one minus the ratio of summed elapsed times. Other changes use E minus D. The 10,000 paired bootstrap draws resample whole domains within profile and order. Each draw includes 48 domains and both prefixes. The estimates apply to this balanced mix of synthetic tasks with shared templates. They do not establish a theoretical optimum or predict workloads with changing match inputs.")
line()
line("## Provider usage and outcomes")
line()
const all = data.rows
const batches = all.flatMap(r => r.batches)
const total = sum(all.map(tokens))
line("The [ledger](incremental" + suffix + "-observations.json) contains " + sum(batches.map(b => b.scores.length)) +
  " questions in " + sum(batches.map(b => b.requests)) + " logical requests across " + batches.length +
  " sequential batches. Gemini reported " + total + " input tokens, an estimated $" + (total/1e7).toFixed(7) +
  " at the [standard paid rate](pricing.md). Actual billing and retry counts are unknown. No coding model was involved.")
line()
table(["Arm", "Questions", "Logical requests", "Batches", "Tokens", "USD / 1,000 events", "Total seconds", "Reused match scores", "Guidance characters"],
  arms.map(arm => {
    const rows = all.filter(r => r.arm === arm)
    const bs = rows.flatMap(r => r.batches)
    const t = stats(recorded,arm)
    return [arm, sum(bs.map(b => b.scores.length)), sum(bs.map(b => b.requests)), bs.length,
      sum(rows.map(tokens)), usd(t.cost), (t.ms / 1000).toFixed(3), sum(rows.map(r => r.reused)), sum(rows.map(r => r.chars))]
  }))
table(["Arm", "Exact prefixes", "Applicable hits / required", "Extra", "Pruned targets", "Instructions sent / required", "Premature passes", "Violations"],
  arms.map(arm => {
    const rows = all.filter(r => r.arm === arm)
    const n = sum(rows.map(required))
    return [arm, rows.filter(r => r.exact).length + "/" + rows.length, (n-sum(rows.map(r => r.missing.length))) + "/" + n,
      sum(rows.map(r => r.extra.length)), sum(rows.map(r => r.skipped.length)), sum(rows.map(instructions)) + "/" + n/2,
      sum(rows.map(r => r.passes.length)),sum(rows.map(r => r.violations.length))]
  }))
line("There were " + missing.length + " prefixes with missing scores or usage and " + overtime.length +
  " over the 5 s application deadline. Pruned targets count expected leaves never reached by matching. Unlike the [earlier experiment](decision-report.md), this comparison omits the flat arm and cannot isolate causation for a routing miss.")
line()
line("## Latency and sensitivity")
line()
const timing = (xs:number[]) => [quantile(xs,.5),quantile(xs,.95)].map(ms).join(" / ")
table(["Profile", "Pairs", "D prompt ms", "E prompt ms", "D read ms", "E read ms", "Time reduction"],
  ["all", ...profiles, ...orders].map(label => {
    const group = recorded.filter(p => label==="all" || p.order===label || p.profile===label)
    return [label, group.length, ...[0,1].flatMap(i => arms.map(arm => timing(group.map(p=>p[arm].ms[i]!)))), pct(compare(group).reduction)]
  }))
line("Each latency cell gives median / p95, nearest rank. DE means full traversal ran first. ED means incremental traversal ran first. Profile and order breakdowns are descriptive. The confirmatory comparison uses all pairs, including reads with zero requests.")
line()
if (overtime.length) {
  const kept = recorded.filter(p => !overtime.some(r => r.index === p.index))
  const bounded = (arm: Arm) => sum(all.filter(r => r.arm === arm).map(r => Math.min(r.ms, 5000)))
  line("As a post-hoc sensitivity check, capping each prefix at five seconds gives a reduction of " + pct(1 - bounded("E")/bounded("D")) +
    ". Omitting both sides of each affected pair gives " + pct(compare(kept).reduction) +
    ". Neither adjustment enters the decision above. The live hooks would time out on any such prefix.")
  line()
}
if (errors.length || overtime.length || missing.length) {
  line("## Exceptions")
  line()
  table(["Domain", "Arm", "Event", "Expected", "Matched", "Disclosed", "Pass", "Violation", "Time ms", "Complete usage and scores"],
    all.filter(r => !r.exact || overtime.includes(r) || missing.includes(r)).map(r => {
      const pair = pairs[r.index]!
      const ids = (items: string[]) => items.join(", ") || "—"
      return [pair.domain.name,r.arm,r.prefix?"read":"prompt",ids(pair.expected),ids(r.matched),ids(r.disclosed),ids(r.passes),ids(r.violations),ms(r.ms),missing.includes(r)?"No":"Yes"]
    }))
}
line("## Reproduction")
line()
line("Run `bun --no-env-file evals/session/incremental-report.ts" + option + " | diff -u evals/session/incremental" + suffix + "-report.md -` from the project root. The [runner](incremental-trial.ts) checks the SHA-256 of every ordered provider batch, reconstructs all decisions and verifies the original schedule. Run `bun --no-env-file evals/session/incremental-trial.ts plan" + option + "` for offline request planning. For a paid replication, use a disposable copy without this ledger and run `bun evals/session/incremental-trial.ts live" + option + "` with GEMINI_API_KEY configured.")
line()
line("Run window " + data.started + " to " + data.finished + ". Source fingerprint `" + data.source + "`.")
console.log(doc.join("\n"))
