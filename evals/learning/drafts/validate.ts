import { compare } from "./compare.ts"
import { output } from "./data.ts"
import { hash } from "./model.ts"
import { score, type Snapshot } from "./score.ts"
import type { Method } from "./write.ts"

const snapshot: Snapshot = await Bun.file(output + "/drafts.json").json()
const selection: { winner: Method; fingerprint: string } = await Bun.file(output + "/selection.json").json()
if (selection.fingerprint !== hash(JSON.stringify(snapshot))) throw new Error("Drafts differ from development")
if (selection.winner === "baseline") throw new Error("No challenger qualified on development files")

const lock = Bun.file(output + "/validation-plan.json")
const plan = { ...selection, samples: 5000 }
if ((await lock.exists()) && JSON.stringify(await lock.json()) !== JSON.stringify(plan))
  throw new Error("Validation already assigned to different drafts. Use fresh data for future decisions.")
await Bun.write(lock, JSON.stringify(plan, null, 2))

const baseline = await score(snapshot, "baseline", "test")
const proposed = await score(snapshot, selection.winner, "test")
const report = { ...plan, ...compare(baseline, proposed, plan.samples) }
await Bun.write(output + "/validation.json", JSON.stringify(report, null, 2))
console.log(report)
