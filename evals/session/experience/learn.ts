import { history } from "./history.ts"
import { stored } from "./client.ts"
import { author } from "./plan.ts"
import assert from "node:assert/strict"

export async function learn(dir: string, live = false) {
  const { investigations, controls, ambiguous } = await history()
  const examples = [...controls, ...investigations, ambiguous].sort((a, b) => a.id.localeCompare(b.id))
  const prompt = author + "\n" + JSON.stringify(examples)
  const row = await stored(dir, "author", prompt, live)
  assert(row.status === 0 && row.tokens && !row.calls.length)
  const lesson = JSON.parse(row.reply.replace(/^```(?:json)?\s*|\s*```$/g, "")) as {
    labels: Record<string, string>
    sources: string[]
    match: string
    guidance: string
    earliest: string
  }
  assert.deepEqual(Object.keys(lesson.labels).sort(), examples.map((e) => e.id).sort())
  const label = (id: string) => lesson.labels[id]
  const counts = {
    effective: investigations.filter((e) => label(e.id) === "practice").length,
    expected: controls.filter((e) => label(e.id) === "expected").length,
    falseAlarms: controls.filter((e) => label(e.id) === "error").length,
    ambiguous: label(ambiguous.id)
  }
  return { lesson, counts }
}
if (import.meta.main) console.log(await learn(Bun.argv[3] ?? import.meta.dir, Bun.argv[2] === "live"))
