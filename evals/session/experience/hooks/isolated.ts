// Only the revised parent and child. No starter diagnosis or flat comparator.
import assert from "node:assert/strict"
import { diagnosis } from "./diagnosis.ts"
import { run } from "./run.ts"
import { digest } from "../client.ts"
import { validate } from "../../../../session/rules.ts"

export async function isolated(dir: string) {
  const { plans, jobs } = await diagnosis(dir)
  const retained = structuredClone(plans.revised)
  retained[0]!.context = { on: "prompt", keep: true }
  validate(retained)
  const variants = { prompt: plans.revised, retained }
  const order = ["prompt", "retained"] as const
  return {
    variants,
    jobs: jobs
      .filter((j) => j.arm === "revised")
      .flatMap((j, i) =>
        (i % 2 ? [...order].reverse() : order).map((arm) => ({ ...j, arm, rules: variants[arm], isolated: true }))
      )
  }
}
export const compact = (jobs: Awaited<ReturnType<typeof isolated>>["jobs"]) =>
  jobs.filter((job) => job.arm === "prompt").map((job) => ({ ...job, arm: "compact" }))
if (import.meta.main) {
  const dir = Bun.argv[3] ?? import.meta.dir
  const { variants, jobs } = await isolated(dir)
  if (!["live", "compact"].includes(Bun.argv[2] ?? "")) console.log(variants, digest(variants))
  else {
    assert.equal(Bun.argv[4], digest(variants))
    if (Bun.argv[2] === "compact") await run(dir + "/compact.json", compact(jobs))
    else await run(dir + "/isolated.json", jobs)
  }
}
