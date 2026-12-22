import assert from "node:assert/strict"
import { tasks, type Task } from "../plan.ts"
import { learn } from "../learn.ts"
import { digest } from "../client.ts"
import { author, revise } from "./author.ts"
import { run } from "./run.ts"

const field: Task = {
  id: "field",
  prompt:
    "A lint-anything finding reads 'violation 0.97 app/post.ts:1-1 billing/region Forbidden destination.' What is the numeric score in that line? Give just the number. No commands.",
  answer: "0.97",
  files: {},
  evidence: [],
  relevant: false
}
function changed(id: string, name: string, line: string, requirement: string, answer: string): Task {
  const path = "src/" + id + ".ts"
  const files = {
    [path]: line + "\n",
    [".lint-anything/rules/" + name + ".md"]:
      "---\nselect: bun select.ts\ncriteria: {true: Violation., false: Allowed.}\n---\n" + requirement + "\n"
  }
  return {
    id,
    files,
    answer,
    evidence: [line, requirement],
    relevant: true,
    prompt:
      "Investigate this lint-anything finding. Should it stand? Reply only KEEP or DISMISS. Do not rerun the check.\nviolation 0.97 " +
      path +
      ":1-1 " +
      name +
      " Policy breach."
  }
}
const earlier = [...tasks.slice(0, 4), field, tasks[5]!]
const fresh = [
  changed("delay", "worker/retries", "export const retries = 3", "Three or fewer retries are allowed.", "DISMISS"),
  changed("length", "io/size", "export const chunkSize = 42", "The maximum permitted chunk size is 32.", "KEEP")
]
export async function diagnosis(dir: string) {
  const { lesson } = await learn(import.meta.dir + "/..")
  const initial = await author(dir),
    revised = await revise(dir)
  const { parents, ...child } = initial[1]!
  const flat = [{ ...child, match: lesson.match, body: lesson.guidance }]
  const plans = { flat, initial, revised }
  const order = ["flat", "initial", "revised"] as const
  const jobs = [
    ...earlier.flatMap((task, i) => [...order.slice(i % 3), ...order.slice(0, i % 3)].map((arm) => ({ arm, task }))),
    ...fresh.map((task) => ({ task, arm: "revised" as const }))
  ]
  // Prevent a missing selector in the earlier read-only fixture from causing a
  // separate Stop error. There are no intended project scan targets here.
  return {
    plans,
    jobs: jobs.map(({ arm, task }) => ({
      arm,
      rules: plans[arm],
      summarizeReads: true,
      task: task.relevant
        ? { ...task, files: { ...task.files, "select.ts": "// No items in this read-only task.\n" } }
        : task
    }))
  }
}
if (import.meta.main) {
  const dir = Bun.argv[3] ?? import.meta.dir
  const { plans, jobs } = await diagnosis(dir)
  if (Bun.argv[2] !== "live") console.log(plans, digest(plans))
  else {
    assert.equal(digest(plans), Bun.argv[4])
    await run(dir + "/diagnosis.json", jobs)
  }
}
