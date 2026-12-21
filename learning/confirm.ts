// Fix reports are acknowledgements only. A dispute or a review lookup
// separately invokes the selector bound to the original check.
import { confirm, reference } from "../timeline/activity.ts"
import { dispute, reviews, verdict } from "./dispute.ts"

async function report(input: unknown) {
  if (!input || typeof input !== "object") throw Error()
  if (Object.hasOwn(input,"verdict")) return console.log(JSON.stringify(verdict(input)))
  if (Object.hasOwn(input,"dispute")) return console.log(JSON.stringify(await dispute(input)))
  if (Object.hasOwn(input,"reviews")) return console.log(JSON.stringify(await reviews(input)))
  if (!("check" in input && "fixes" in input)) throw Error()
  const { check, fixes } = input
  const entries = new Set<string>()
  if (typeof check !== "string" || !Array.isArray(fixes)) throw new Error()
  for (const { rule, location } of fixes) {
    if (typeof rule !== "string" || typeof location !== "string") throw new Error()
    entries.add(reference(rule, location))
  }
  if (!confirm(check, entries)) throw new Error()
}

let request
try {
  request = await Bun.stdin.json()
  await report(request)
} catch {
  if (request?.dispute || request?.reviews || request?.verdict)
    console.log(JSON.stringify({status:"unresolved",reviewQueued:false}))
  else console.error("Could not match these fixes to an outstanding lint-anything check.")
  process.exitCode = 1
}
