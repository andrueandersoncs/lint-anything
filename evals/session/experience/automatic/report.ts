// Offline verification of transport, answers and attribution. No login or
// model required. Keep unexpected outcomes in their originally assigned arm.
import assert from "node:assert/strict"
import { model } from "../../incremental-plan.ts"
import { expected, installation, preview, schedule } from "./plan.ts"
import type { Row } from "./run.ts"

const stock = preview || Bun.argv[2] === "--stock"
const { fingerprint } = installation(stock)
const input =
  Bun.argv[stock ? 3 : 2] ??
  import.meta.dir + (preview ? "/preview.jsonl" : stock ? "/stock.jsonl" : "/receipts.jsonl")
const [header, ...rows] = (await Bun.file(input).text())
  .trimEnd()
  .split("\n")
  .map((line) => JSON.parse(line)) as [{ fingerprint: string; model: string }, ...Row[]]
assert.deepEqual(header, { fingerprint, model })
assert.equal(rows.length, schedule.length)
const arm = (r: Row) => r.prompt?.arm
const sent = (r: Row) => !!r.prompt?.advice
const first = (r: Row) => r.calls.find((c) => c.op !== "help")?.op === "answer"
const correct = (r: Row) => r.answer && r.calls.some((c) => c.op === "answer" && c.verified)
const score: Row[] = [],
  nearby: Row[] = []
for (const [i, r] of rows.entries()) {
  const t = schedule[i]!
  assert.equal(r.task, t.id)
  assert.equal(r.status, 0, t.id)
  assert(r.start && r.prompt?.kind === "prompt" && r.stop?.kind === "stop" && r.usage && r.batches > 0, t.id)
  assert.equal(r.errors, 0, t.id)
  if (stock) {
    assert(r.prompt.rules && r.prompt.path?.length === 0, t.id)
    assert.equal(r.prompt.rules, rows[0]!.prompt!.rules, t.id)
  }
  assert(!r.blocked && !r.gaps, t.id)
  assert.equal(r.events, 3 + 2 * r.calls.length, t.id)
  assert(r.pairs.length === r.calls.length && r.pairs.every(Boolean), t.id)
  for (const call of r.calls) {
    assert(call.verified, t.id)
    assert.equal(call.code, expected(t, call.op).code, t.id)
  }
  if (preview) {
    const attempted = r.calls.findIndex((c) => c.op === "preview")
    assert.equal(r.requested, attempted >= 0, t.id)
    if (r.markerAfter) {
      assert(attempted >= 0 && r.markerAfter === attempted + 1, t.id)
      assert.equal(r.calls[r.markerAfter]?.op, "answer", t.id)
    }
  }
  if (t.wrong) {
    assert.equal(r.prompt.arm, r.stop.arm)
    assert.equal(r.prompt.node, r.stop.node)
    const silent = preview && arm(r) === "control" && !r.markerAfter
    assert.equal(
      r.stop.outcome,
      !correct(r) ? "miss" : first(r) ? "direct" : silent ? "retry" : "recovery",
      t.id
    )
    if (preview && r.stop.outcome === "recovery") assert(r.markerAfter, t.id)
    score.push(r)
  } else nearby.push(r)
}

function stats(rows: Row[]) {
  return {
    sessions: rows.length,
    sent: rows.filter(sent).length,
    ...(preview && {
      requests: rows.filter((r) => r.requested).length,
      reports: rows.filter((r) => r.markerAfter).length
    }),
    first: rows.filter(first).length,
    correct: rows.filter(correct).length,
    calls: rows.reduce((n, r) => n + r.calls.length, 0),
    ms: rows.reduce((n, r) => n + r.ms, 0),
    hookMs: rows.reduce((n, r) => n + r.hookMs, 0),
    batches: rows.reduce((n, r) => n + r.batches, 0),
    input: rows.reduce((n, r) => n + r.usage!.input, 0),
    output: rows.reduce((n, r) => n + r.usage!.output, 0)
  }
}
const group = (name: string) => score.filter((r) => arm(r) === name)
const baseline = group("observe"),
  control = group("control"),
  trial = group("trial"),
  active = group("active")
console.table({
  observe: stats(baseline),
  control: stats(control),
  trial: stats(trial),
  active: stats(active),
  nearby: stats(nearby)
})
// Test the hypothesis only after reporting all outcomes. This is a
// deliberately small, deterministic acceptance check, not a significance test.
assert(baseline.filter((r) => r.stop?.outcome === "recovery" && !first(r) && correct(r)).length >= 2)
assert(control.length >= 2 && trial.length >= 2 && active.length >= 1)
assert(control.some((r) => r.stop?.outcome === "recovery"))
assert(trial.every(first) && control.every(correct))
assert(stats(trial).calls < stats(control).calls)
assert.deepEqual(score.slice(0, 7).map(arm), [
  "observe",
  "observe",
  "control",
  "trial",
  "trial",
  "control",
  "active"
])
assert(
  score.every((r) =>
    stock ? r.prompt?.node === "query" : r.prompt?.node === "exp-path" && r.prompt.path?.includes("exp-path")
  )
)
assert(rows.every((r) => sent(r) === (arm(r) === "trial" || arm(r) === "active")))
assert(rows.every((r) => !!r.prompt?.emitted === sent(r)))
assert.equal(new Set([...trial, ...active].map((r) => r.prompt?.advice)).size, 1)
assert(nearby.every((r) => !sent(r) && !r.prompt?.emitted && correct(r)))
assert(trial.filter(first).length / trial.length > control.filter(first).length / control.length)
assert([...trial, ...active].every(correct))
const promoted = score.findIndex((r) => r.stop?.stage === "active")
assert(promoted >= 0 && score.slice(promoted + 1).some((r) => arm(r) === "active" && first(r) && correct(r)))
console.log("Fresh agent succeeded on the first attempt after automatic activation.")
