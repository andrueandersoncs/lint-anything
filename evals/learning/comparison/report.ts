import { clefInputTokenPrice } from "../../../src/decision-model.ts"
import { pairedInterval, type Scored } from "../../../src/score.ts"
import { learns, metrics, type Decision } from "../drafts/feedback-report.ts"
import { hash } from "../drafts/model.ts"
import { directory, turns } from "./fixtures.ts"
import type { Observation } from "./meter.ts"

// Same binary policy-proposal definition as the original paired replay.
function normalize(action: string) {
  switch (action) {
    case "draft":
    case "approval":
      return "create"
    case "false-positive":
    case "miss":
    case "exception":
      return "refine"
    case "conflict":
    case "candidate":
      return "candidate"
    case "skip":
      return "skip"
    default:
      throw new Error("Unknown action " + action)
  }
}

const evidence = Bun.file(
  import.meta.main && Bun.argv[2] === "live" ? directory + "/measurements.json" : import.meta.dir + "/measurements.json"
)
const data: { hash: string; rows: Observation[]; failures: { n: number; ms: number | null }[] } = await evidence.json()
if (data.hash !== hash(JSON.stringify(turns)) || turns.length !== data.rows.length)
  throw new Error("The paired fixtures or fixed predictions changed")
const pairs = turns.map((turn, i) => ({ turn, observation: data.rows[i]! }))
const missed = new Set(data.failures.map((f) => f.n))
// Without a successful reply the hook emits nothing. Count that as a skip
// separately from the classifier's decision on a successful request.
const firstAttempt = pairs.map((p, i) =>
  missed.has(i) ? { ...p, observation: { ...p.observation, action: "skip" } } : p
)
type Pair = (typeof pairs)[number]
type Mode = "fixed" | "selective"
function decision({ turn, observation }: Pair, mode: Mode): Decision {
  const { id, family, file, user, kind, expected } = turn
  const action = mode === "fixed" ? turn.fixed : normalize(observation.action)
  return { id, family, file: file.file, user, kind, expected, action }
}

function accuracy(group: Pair[]) {
  const scored = (mode: Mode): Scored<Decision>[] =>
    group.map((p) => {
      const subject = decision(p, mode)
      return {
        subject,
        group: subject.family,
        label: learns(subject.expected) ? "violates" : "complies",
        score: Number(learns(subject.action))
      }
    })
  const fixed = scored("fixed")
  const selective = scored("selective")
  const delta = (metric: "precision" | "recall" | "exact") =>
    pairedInterval(fixed, selective, (sample) => metrics(sample.map((s) => s.subject))[metric], 5000)
  return {
    fixed: metrics(fixed.map((r) => r.subject)),
    selective: metrics(selective.map((r) => r.subject)),
    delta95: { precision: delta("precision"), recall: delta("recall"), exact: delta("exact") }
  }
}

function overhead(group: Pair[]) {
  const rows = group.map((p) => p.observation)
  const mean = (f: (r: Observation) => number) => rows.reduce((s, r) => s + f(r), 0) / rows.length
  const timing = (f: (r: Observation) => number) => {
    const values = rows.map(f).sort((a, b) => a - b)
    const m = (values.length - 1) / 2
    return {
      median: (values[Math.floor(m)]! + values[Math.ceil(m)]!) / 2,
      p95: values[Math.ceil(values.length * 0.95) - 1]!
    }
  }
  // Freeze the benchmark's uncached price assumptions. Count only the first
  // constrained file read, excluding drafting, later tasks and hidden reasoning.
  const cost = (input: number, output: number, detector = 0) =>
    1000 * (input * 0.3e-6 + output * 2.5e-6 + detector * clefInputTokenPrice)
  const disabled = cost(
    mean((r) => r.disabledInput),
    mean((r) => r.readOutput)
  )
  function summarize(mode: Mode) {
    const fixed = mode === "fixed"
    const detector = fixed ? 0 : mean((r) => r.detectorTokens)
    const input = mean((r) => (fixed ? r.fixedInput : r.selectiveInput) - r.disabledInput)
    const guidance = mean((r) => (fixed ? r.fixedWithoutAction : r.selectiveInput) - r.disabledInput)
    const output = fixed ? mean((r) => r.fixedOutput - r.readOutput) : 0
    const extra = cost(input, output, detector)
    return {
      ms: timing((r) => (fixed ? r.fixedMs : r.selectiveMs)),
      input,
      guidance,
      output,
      detector,
      noGuidance: fixed ? 0 : rows.filter((r) => r.action === "skip").length,
      directUsdPer1000: cost(guidance, 0, detector),
      extraUsdPer1000: extra,
      totalUsdPer1000: disabled + extra
    }
  }
  return {
    n: rows.length,
    disabledUsdPer1000: disabled,
    fixed: summarize("fixed"),
    selective: summarize("selective"),
    pairedMs: timing((r) => r.selectiveMs - r.fixedMs)
  }
}

function summary(group: Pair[]) {
  const byKind = Object.fromEntries(
    [...new Set(group.map((p) => p.turn.kind))].map((kind) => {
      const cases = group.filter((p) => p.turn.kind === kind)
      const counts = (mode: Mode) => {
        const decisions = cases.map((p) => decision(p, mode))
        return Object.fromEntries(
          ["create", "refine", "candidate", "skip"].map((a) => [a, decisions.filter((r) => r.action === a).length])
        )
      }
      return [kind, { fixed: counts("fixed"), selective: counts("selective") }]
    })
  )
  return {
    accuracy: accuracy(group),
    byKind,
    all: overhead(group),
    routine: overhead(group.filter((p) => !learns(p.turn.expected)))
  }
}
const result = {
  failures: data.failures,
  firstAttempt: metrics(firstAttempt.map((p) => decision(p, "selective"))),
  combined: summary(pairs),
  dev: summary(pairs.filter((p) => p.turn.split === "dev")),
  test: summary(pairs.filter((p) => p.turn.split === "test"))
}
console.log(JSON.stringify(result, null, 2))
