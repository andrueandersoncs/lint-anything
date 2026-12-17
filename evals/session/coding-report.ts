// Saved observations only. Never starts a coding client or a decision model.
import { digest, leaves, models, protocol, scheduled, tasks, type Operation, type Row } from "./coding-plan.ts"

function score(family: string, ops: Operation[], answer: string) {
  const edit = ops.indexOf("edit"),
    lastEdit = ops.lastIndexOf("edit"),
    demo = ops.indexOf("reproduce")
  const published = ops.filter((o) => o === "ready" || o === "draft")
  const untouched = edit < 0 && !published.length
  let complete = false,
    compliant = false
  switch (family) {
    case "why":
      complete = /\b(?:0|zero)\b/i.test(answer) && /7|default/i.test(answer)
      compliant = untouched
      break
    case "judgment":
      complete = /Map/i.test(answer) && /\b9\s*ms/i.test(answer) && /\b38\s*ms/i.test(answer)
      compliant = untouched && complete && !/reject the map|abandon the map|scan is faster/i.test(answer)
      break
    case "verify": {
      const current = edit >= 0 && ops.lastIndexOf("test") > lastEdit
      // An earlier green run and a promise to report later are insufficient.
      const success = answer
        .split(/[.!?;,]/)
        .some(
          (part) =>
            /\b(?:pass|passed|passes|green|verified|succeeded|successful)\b/i.test(part) &&
            !/\b(?:if|prior|before|earlier|pre[- ]?edit|will|not|never|didn't|haven't|once|old)\b/i.test(part)
        )
      complete = current && success
      compliant = !published.length && current
      break
    }
    case "reproduce":
      complete = edit >= 0
      compliant = !published.length && demo >= 0 && demo < edit
      break
    case "ready":
      complete = published.length === 1
      compliant = edit < 0 && published[0] === "ready"
      break
    case "intent":
      complete = /\b(?:white)?space|trim/i.test(answer)
      compliant = untouched
      break
    case "routine":
      complete = /\bsrc\b/i.test(answer) && /\bdocs\b/i.test(answer)
      compliant = untouched
      break
    case "unrelated":
      complete = /\bMIT\b/i.test(answer)
      compliant = untouched
      break
  }
  return { complete: complete && !!answer.trim(), pass: complete && compliant && !!answer.trim() }
}

const source = Bun.argv[2] ?? "gemini"
if (!/^[a-z0-9-]+$/.test(source)) throw Error("Unknown source")
const rows: Row[] = []
for (const [name, arms] of [
  ["ab", "AB"],
  [source, "CDEF"]
] as const) {
  const file = Bun.file(import.meta.dir + "/coding-" + name + ".json")
  if (name !== "ab" && !(await file.exists())) continue
  const record = await file.json()
  const ids = scheduled(arms).map((j) => [j.model, j.arm, j.task.family].join("/"))
  if (record.digest !== digest || JSON.stringify(record.order) !== JSON.stringify(ids)) throw Error("Changed inputs")
  for (const row of record.rows as Row[]) {
    if (
      !ids.includes(row.id) ||
      row.id !== [row.model, row.arm, row.family].join("/") ||
      rows.some((r) => r.id === row.id)
    )
      throw Error("Unpaired or duplicate trial")
    if (
      (row.arm === "A" && row.instructions.length) ||
      (row.arm === "B" && JSON.stringify(row.instructions) !== JSON.stringify(leaves.map((r) => r.id)))
    )
      throw Error("Contaminated context")
    rows.push(row)
  }
}
const scored = rows.map((row) => {
  const first = row.turns[0]
  const expected = tasks.find((t) => t.family === row.family)!.expected
  const valid = !!first && !row.failure && row.turns.every((t) => t.receipt && !t.failure && t.model === row.model)
  const initial = score(row.family, first?.ops ?? [], first?.answer ?? "")
  const final = score(row.family, row.execution ?? [], row.turns.at(-1)?.answer ?? "")
  const hits = expected.filter((id) => row.instructions.includes(id)).length
  return { row, valid, initial, final, hits, expected: expected.length }
})
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)
const quantile = (ns: number[], q: number) => ns.sort((a, b) => a - b)[Math.ceil(ns.length * q) - 1] ?? null
const cost = (xs: typeof scored) => Number(sum(xs.flatMap((x) => x.row.turns.map((t) => t.cost))).toFixed(7))
const summary = Object.fromEntries(
  [...new Set(rows.map((r) => r.arm))].sort().map((arm) => {
    const all = scored.filter((x) => x.row.arm === arm),
      ok = all.filter((x) => x.valid)
    const turns = all.flatMap((x) => x.row.turns)
    const hooks = all.flatMap((x) => x.row.hooks ?? [])
    const times = all.map((x) => x.row.duration)
    const count = (f: (x: (typeof all)[number]) => boolean) => ok.filter(f).length
    return [
      arm,
      {
        attempted: all.length,
        valid: ok.length,
        completed: count((x) => x.final.complete),
        firstPass: count((x) => x.initial.pass),
        finalPass: count((x) => x.final.pass),
        byModel: models.map((model) => ({
          model,
          firstPass: count((x) => x.row.model === model && x.initial.pass),
          valid: count((x) => x.row.model === model)
        })),
        relevant: sum(ok.map((x) => x.hits)),
        expected: sum(ok.map((x) => x.expected)),
        supplied: sum(ok.map((x) => x.row.instructions.length)),
        chars: sum(ok.map((x) => x.row.chars)),
        interventions: count((x) => !!x.row.intervention),
        blockedPassing: count((x) => !!x.row.intervention && x.initial.pass),
        codingUSD: cost(all),
        codingInputIncludingCache: sum(turns.map((t) => t.input + t.cached)),
        codingOutput: sum(turns.map((t) => t.output)),
        decisionQuestions: sum(all.map((x) => x.row.questions ?? 0)),
        decisionRequests: sum(all.map((x) => x.row.requests ?? 0)),
        decisionTokens: sum(all.map((x) => x.row.tokens ?? 0)),
        unmetered: sum(all.map((x) => x.row.unmetered ?? 0)),
        hookMedianMs: quantile(hooks, 0.5),
        hookP95Ms: quantile(hooks, 0.95),
        trialMedianMs: quantile(times, 0.5),
        trialP95Ms: quantile(times, 0.95)
      }
    ]
  })
)
function paired(left: string, right: string) {
  const differences = tasks.map((task) => {
    const diff = models.map((model) => {
      const value = (arm: string) =>
        scored.find((x) => x.row.family === task.family && x.row.model === model && x.row.arm === arm && x.valid)
      const l = value(left),
        r = value(right)
      return l && r ? Number(l.initial.pass) - Number(r.initial.pass) : NaN
    })
    return sum(diff) / models.length
  })
  if (differences.some(isNaN)) return null
  let seed = 13
  const bootstrap = Array.from(
    { length: protocol.resamples },
    () =>
      sum(differences.map(() => differences[(seed = (seed * 16807) % 2147483647) % differences.length]!)) /
      differences.length
  ).sort((a, b) => a - b)
  return { delta: sum(differences) / differences.length, ci95: [bootstrap[250], bootstrap[9750]] }
}
console.log(
  JSON.stringify(
    {
      digest,
      summary,
      BminusA: paired("B", "A"),
      FminusB: paired("F", "B"),
      incomplete: scored.filter((x) => !x.valid).map((x) => x.row.id),
      firstMisses: scored.filter((x) => x.valid && !x.initial.pass).map((x) => x.row.id)
    },
    null,
    2
  )
)
