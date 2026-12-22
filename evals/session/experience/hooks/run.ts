import assert from "node:assert/strict"
import { renameSync, writeFileSync } from "node:fs"
import { installedJobs, markerJobs } from "./plan.ts"
import { session, type Job } from "./native.ts"

export type Row = Awaited<ReturnType<typeof session>>

export async function run(path: string, jobs: Job[], queues = 2) {
  assert(!(await Bun.file(path).exists()), "Use a fresh output path")
  const rows: Record<string, Row> = {}
  const names = [...new Set(jobs.map((j) => j.task.id))]
  // Preserve the order of interventions on each task.
  async function queue(i: number) {
    for (const job of jobs.filter((j) => names.indexOf(j.task.id) % queues === i)) {
      const key = job.task.id + "-" + job.arm
      assert(!rows[key])
      const row = await session(job)
      rows[key] = row
      writeFileSync(path + ".tmp", JSON.stringify(rows, null, 2) + "\n")
      renameSync(path + ".tmp", path)
      console.log(
        key,
        row.status,
        row.calls.map((c) => c.code),
        row.events.flatMap((e) => e.sent),
        row.notes.length,
        row.events.filter((e) => e.gap).length
      )
    }
  }
  await Promise.all(Array.from({ length: queues }, (_, i) => queue(i)))
}
if (import.meta.main) {
  const followup = Bun.argv[2] === "marker"
  assert((Bun.argv[2] === "live" || followup) && Bun.argv[3], "Specify live or marker and an unused output path.")
  await run(Bun.argv[3]!, followup ? markerJobs : installedJobs, followup ? 1 : 2)
}
