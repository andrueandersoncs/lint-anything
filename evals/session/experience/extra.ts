import { challenges } from "./challenge.ts"
import { stored } from "./client.ts"
import { student } from "./plan.ts"
import type { Trial } from "./trial.ts"

export async function extras(dir: string, live = false) {
  const rows: Trial[] = []
  for (const [i, task] of challenges.entries()) {
    for (const arm of i % 2 ? (["report", "silent"] as const) : (["silent", "report"] as const)) {
      const prompt = student(task, arm, "")
      const row = await stored(dir, task.id + "-" + arm, prompt, live, task.files)
      if (live) console.log(task.id, arm, row.status, row.ms, row.calls.length, row.notes.length)
      rows.push({ task, arm, run: row })
    }
  }
  return rows
}
if (import.meta.main) await extras(Bun.argv[3] ?? import.meta.dir, Bun.argv[2] === "live")
