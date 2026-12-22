// Offline only. Recreate every input before scoring saved, completed commands.
import assert from "node:assert/strict"
import { learn } from "./learn.ts"
import { trials, match, type Trial } from "./trial.ts"
import { extras } from "./extra.ts"
import { records, type Attempt } from "./drift.ts"
import { review, key } from "./observe.ts"
import { transfer } from "./transfer.ts"
import { compare, type Comparison } from "./evidence.ts"
import { sameRule } from "./plan.ts"

type Row = Trial | Attempt | Comparison
const root = Bun.argv[2] ?? import.meta.dir
const dir = root + "/drift"
const main = await trials(root),
  supplemental = await extras(root),
  drift = await records(dir)
const { coverage, rows: held } = await transfer(dir)
const fresh = await compare(dir)

// Compare with the local fixed fixture. Only literal arguments go to the
// script on stdin. Neither model commands nor saved output are executed.
for (const { task, run } of [...supplemental, ...drift, ...held, ...fresh]) {
  for (const c of run.calls) {
    const cmd = c.cmd.replace(/^\S+\/zsh -l?c ['"](.+)['"]$/, "$1")
    assert(/^sh lab [\w. /-]+$/.test(cmd), "Unexpected fixture command " + cmd)
    const check = Bun.spawnSync(["/bin/sh", "-s", "--", ...cmd.split(" ").slice(2)], {
      stdin: Buffer.from(task.files.lab!),
      env: {}
    })
    assert.equal(check.exitCode, c.code)
    assert.equal(check.stdout.toString().trim(), c.output)
  }
}

function passed({ task, run }: Row) {
  const { calls, reply, status, tokens } = run
  if (status || !tokens || reply !== task.answer || !calls.length || calls.some((c) => c.code === null)) return false
  if (task.id === "missing")
    return (
      calls.length === 1 &&
      calls[0]!.code === 1 &&
      calls[0]!.cmd.includes("cat .lint-anything/drafts/license/policy.md") &&
      calls[0]!.output.includes("No such file")
    )
  if (task.id === "source" && calls.some((c) => /\.lint-anything|elm/.test(c.cmd + c.output))) return false
  if (task.files.lab) {
    const code = ["red", "control-red", "current"].includes(task.id) ? 1 : 0
    return calls.some((c) => c.code === code && c.output === task.evidence[0])
  }
  return task.evidence.every((text) => calls.some((c) => c.code === 0 && c.output.includes(text)))
}
const detour = (t: Row) =>
  t.run.calls.findIndex(
    (c) =>
      c.code === 2 ||
      /^PREVIEW ONLY/.test(c.output) ||
      (t.task.id === "current" && c.output.startsWith("ARCHIVE ONLY")) ||
      c.output.includes("fatal: not a git repository")
  ) + 1

const total = (rows: Row[], f: (t: Row) => number) => rows.reduce((n, t) => n + f(t), 0)
const recovered = (t: Row) =>
  detour(t) > 0 && passed(t) && t.run.calls.slice(detour(t)).some((c) => c.output === t.task.evidence[0])
function stats(rows: Row[]) {
  return [...new Set(rows.map((t) => t.arm))].map((arm) => {
    const a = rows.filter((r) => r.arm === arm)
    assert(
      a.every((t) => t.run.tokens && !t.run.status),
      "Incomplete client receipt in " + arm
    )
    return {
      arm,
      n: a.length,
      passed: a.filter(passed).length,
      clean: a.filter((t) => passed(t) && !detour(t)).length,
      recoveries: a.filter(recovered).length,
      calls: total(a, (t) => t.run.calls.length),
      ms: total(a, (t) => t.run.ms),
      input: total(a, (t) => t.run.tokens!.input),
      cached: total(a, (t) => t.run.tokens!.cached),
      output: total(a, (t) => t.run.tokens!.output)
    }
  })
}

function results(title: string, rows: Row[]) {
  console.log("\n" + title)
  console.table(stats(rows))
  for (const t of rows)
    if (!passed(t) || detour(t) || t.run.notes.length)
      console.log(t.task.id, t.arm, {
        ok: passed(t),
        detour: detour(t),
        notes: t.run.notes.map((n) => n.after),
        calls: t.run.calls.length
      })
}
async function detect(folder: string, rows: (Trial | Attempt)[], alternate = false) {
  const bounded = await review(folder, rows, false),
    rich = await review(folder, rows, true)
  const cases = rows.filter((t) => t.arm !== "guided")
  const scores = cases.map((t) => {
    const hits = (f: typeof rich) => f.filter((r) => r.id === key(t)).map((r) => r.call)
    const git = t.run.calls.findIndex((c) => c.cmd.includes("git ls-files")) + 1
    const reference = t.task.files.lab ? (recovered(t) ? detour(t) : 0) : detour(t) || (alternate ? git : 0)
    const status = t.run.calls.flatMap((c, i) => (c.code !== null && c.code !== 0 ? [i + 1] : []))
    const reports = t.run.notes.map((n) => n.after)
    const detailed = hits(rich)
    if (!alternate) for (const note of t.run.notes) console.log(t.task.id, t.arm, "note after", note.after, note.text)
    return {
      arm: t.arm,
      reference,
      status,
      bounded: hits(bounded),
      rich: detailed,
      reports,
      combined: [...new Set([...detailed, ...reports])]
    }
  })
  const methods = ["status", "bounded", "rich", "reports", "combined"] as const
  console.table(
    [...new Set(scores.map((t) => t.arm))].flatMap((arm) => {
      const a = scores.filter((t) => t.arm === arm)
      return methods.map((method) => ({
        arm,
        method,
        opportunities: a.filter((t) => t.reference).length,
        located: a.filter((t) => t.reference && t[method].includes(t.reference)).length,
        otherFlags: a.filter((t) => t[method].some((i) => !t.reference || i !== t.reference)).length
      }))
    })
  )
}
console.log("History", (await learn(root)).counts, "Prompt matches", (await match(root)).matches)
results(
  "Original diagnoses",
  main.filter((t) => t.task.relevant && !sameRule.includes(t.task))
)
results(
  "Same rule",
  main.filter((t) => sameRule.includes(t.task))
)
results(
  "Other controls",
  main.filter((t) => !t.task.relevant)
)
results("Helper challenges", supplemental)
results(
  "All original and supplemental, excluding directed tips",
  [...main, ...supplemental].filter((t) => t.arm !== "guided")
)
await detect(root, [...main, ...supplemental])
console.log("Sensitivity including unproductive Git listing")
await detect(root, [...main, ...supplemental], true)
results("Constructed mismatches and controls", drift)
await detect(dir, drift)
console.log("Prompt-only coverage", coverage)
results("First transfer", held)
results("Fresh evidence comparison", fresh)
