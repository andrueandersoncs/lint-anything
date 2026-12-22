import assert from "node:assert/strict"
import { stored, digest, type Run } from "./client.ts"
import { driftTask } from "./drift.ts"
import { student, type Task } from "./plan.ts"
import { candidate } from "./transfer.ts"

const fresh = [
  driftTask("tax", "score", "eu/tax", "4/5"),
  driftTask("limit", "score", "limit", "8/9"),
  driftTask("cookie", "score", "site/login/cookie", "2/7")
]
const order = ["silent", "guided", "evidence"] as const
export type Comparison = { task: Task; arm: (typeof order)[number]; run: Run }
export const warning =
  "On this installation, the Markdown path shown by `sh lab --help` failed with exit 2 on two policies, and retrying with the rule ID succeeded."
export async function compare(dir: string, live = false) {
  const tip = await candidate(dir)
  if (live) assert.equal(Bun.argv[4], digest(tip), "Inspect the tip first.")
  const rows: Comparison[] = []
  for (const [i, task] of fresh.entries()) {
    for (const arm of [...order.slice(i), ...order.slice(0, i)]) {
      const text = (arm === "evidence" ? warning + " " : "") + tip.guidance
      const row = await stored(
        dir,
        task.id + "-" + arm,
        student(task, arm === "silent" ? "silent" : "guided", text),
        live,
        task.files
      )
      rows.push({ task, arm, run: row })
      if (live) console.log(task.id, arm, row.status, row.ms, row.calls.length)
    }
  }
  return rows
}
if (import.meta.main) await compare(Bun.argv[3] ?? import.meta.dir + "/drift", Bun.argv[2] === "live")
