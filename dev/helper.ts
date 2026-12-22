// Run the source entry point with the hook's model settings even before
// building or installing a package in a development checkout.
import "./model.ts"
import { resolve } from "node:path"

const entries = new Map([
  ["history.js","session/history.ts"], ["review-session.js","session/review-session.ts"],
  ["guide.js","session/guide.ts"], ["candidates.js","learning/candidates.ts"],
  ["confirm.js","learning/confirm.ts"], ["review.js","learning/review.ts"],
  ["replay.js","replay.ts"], ["score.js","score.ts"], ["select.js","select-steps.ts"]
])
const entry = entries.get(Bun.argv[2] ?? "")
if (!entry) throw Error("Unknown development helper")
const child = Bun.spawn([process.execPath, resolve(import.meta.dir,"..",entry), ...Bun.argv.slice(3)], {
  env:process.env, stdin:"inherit", stdout:"inherit", stderr:"inherit"
})
process.exitCode = await child.exited
