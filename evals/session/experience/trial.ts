import assert from "node:assert/strict"
import { learn } from "./learn.ts"
import { arms, sameRule, student, tasks, type Arm, type Task } from "./plan.ts"
import { digest, stored, type Run } from "./client.ts"

export const panel = [...tasks, ...sameRule]
const prompts = panel.map(({ id, prompt }) => ({ id, prompt }))
export async function match(dir: string, live = false) {
  const { lesson } = await learn(dir)
  const prompt =
    "Do not use tools. For each request decide whether the following condition holds. Apply its actual scope literally. Return only JSON mapping every id to true or false.\nCondition: " +
    lesson.match +
    "\n" +
    JSON.stringify(prompts)
  const row = await stored(dir, "match", prompt, live)
  assert(row.tokens && !row.status && !row.calls.length)
  const matches = JSON.parse(row.reply) as Record<string, boolean>
  assert.deepEqual(Object.keys(matches).sort(), panel.map((t) => t.id).sort())
  assert(Object.values(matches).every((v) => typeof v === "boolean"))
  return { matches, lesson }
}

export type Trial = { task: Task; arm: Arm; run: Run }
export async function trials(dir: string, live = false) {
  const { matches, lesson } = await match(dir)
  if (live) assert(Bun.argv[4] === digest(lesson), "Inspect the tip first and pass the digest printed by match")
  const forced = !Object.values(matches).some(Boolean)
  const rows: Trial[] = []
  const schedule = panel.flatMap((task, i) =>
    [...arms.slice(i % 3), ...arms.slice(0, i % 3)]
      .filter((arm) => arm !== "guided" || (forced ? sameRule.includes(task) : matches[task.id]))
      .map((arm) => ({ task, arm }))
  )
  // No two arms of the same task run at the same time.
  for (const { task, arm } of schedule) {
    const prompt = student(task, arm, lesson.guidance)
    const row = await stored(dir, task.id + "-" + arm, prompt, live, task.files)
    rows.push({ task, arm, run: row })
    if (live) console.log(task.id, arm, row.status, row.ms, row.calls.length, row.notes.length)
  }
  return rows
}
if (import.meta.main) {
  const dir = Bun.argv[3] ?? import.meta.dir
  if (Bun.argv[2] === "match") {
    const { matches, lesson } = await match(dir, true)
    console.log(matches, lesson, digest(lesson))
  } else await trials(dir, Bun.argv[2] === "live")
}
