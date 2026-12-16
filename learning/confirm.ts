// The agent identifies only the original findings it introduced and corrected.
// This helper does not run selectors, read the transcript or award fixes.
import { confirm, reference } from "../timeline/activity.ts"

try {
  const { check, fixes } = await Bun.stdin.json()
  const entries = new Set<string>()
  if (typeof check !== "string" || !Array.isArray(fixes)) throw new Error()
  for (const { rule, location } of fixes) {
    if (typeof rule !== "string" || typeof location !== "string") throw new Error()
    entries.add(reference(rule, location))
  }
  if (!confirm(check, entries)) throw new Error()
} catch {
  console.error("Could not match these fixes to an outstanding lint-anything check.")
  process.exitCode = 1
}
