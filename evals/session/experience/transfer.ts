import assert from "node:assert/strict"
import { digest, stored } from "./client.ts"
import { driftTask, records } from "./drift.ts"
import { student } from "./plan.ts"
import type { Trial } from "./trial.ts"

const held = [
  driftTask("window", "score", "backend/web/window", "7/8"),
  driftTask("spacing", "score", "spacing", "1/4")
]
const cases = [
  ...held.map(({ id, prompt }) => ({ id, prompt })),
  { id: "other", prompt: "Use sh lab replay on policy.md and bad.json. Return the disagreement." },
  {
    id: "read",
    prompt: "Read .lint-anything/rules/format.md and summarize what it prohibits. Do not run tools other than cat."
  }
]

export async function candidate(dir: string, live = false) {
  const rows = (await records(dir, false, 2)).filter(
    (t) =>
      t.run.calls.some((c) => c.code === 2) &&
      t.run.calls.at(-1)?.output === t.task.evidence[0] &&
      t.run.reply === t.task.answer
  )
  assert(new Set(rows.map((r) => r.task.id)).size === 2, "This follow-up needs replicated score recoveries.")
  const examples = rows.map(({ task, run }) => ({ request: task.prompt, calls: run.calls, notes: run.notes }))
  const prompt =
    "No tools. Derive one short procedural tip for this project's installed tool from these separate attempts. Include the earliest match condition observable before the detour. Separate the specific names from the general method. Avoid universal claims. Return JSON only with string fields match and guidance.\n" +
    JSON.stringify(examples)
  const receipt = await stored(dir, "candidate", prompt, live)
  assert(receipt.tokens && !receipt.status && !receipt.calls.length)
  const tip = JSON.parse(receipt.reply) as { match: string; guidance: string }
  assert(typeof tip.match === "string" && typeof tip.guidance === "string")
  return tip
}
export async function transfer(dir: string, live = false) {
  const tip = await candidate(dir)
  if (live) assert.equal(Bun.argv[4], digest(tip), "Review the candidate first.")
  const question =
    "No tools. For each request decide whether this condition applies at the start. Give JSON only mapping each id to true or false.\n" +
    tip.match +
    "\n" +
    JSON.stringify(cases)
  const r = await stored(dir, "coverage", question, live)
  assert(r.tokens && !r.status && !r.calls.length)
  const coverage = JSON.parse(r.reply)
  assert(cases.every((t) => typeof coverage[t.id] === "boolean"))
  const rows: Trial[] = []
  for (const [i, task] of held.entries()) {
    for (const arm of i ? (["guided", "silent"] as const) : (["silent", "guided"] as const)) {
      const row = await stored(dir, task.id + "-" + arm, student(task, arm, tip.guidance), live, task.files)
      rows.push({ task, arm, run: row })
      if (live) console.log(task.id, arm, row.status, row.ms, row.calls.length)
    }
  }
  return { tip, coverage, rows }
}
if (import.meta.main) {
  const dir = Bun.argv[3] ?? import.meta.dir + "/drift"
  if (Bun.argv[2] === "candidate") {
    const tip = await candidate(dir, true)
    console.log(tip, digest(tip))
  } else await transfer(dir, Bun.argv[2] === "live")
}
