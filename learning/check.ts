import { BunServices } from "@effect/platform-bun"
import { Effect } from "effect"
import { DecisionModel } from "../src/decision-model.ts"
import { defaultThreshold, lintWith } from "../src/lint.ts"
import { loadPolicies, type Policy } from "../src/policy.ts"
import { killRunningSelectors } from "../src/select.ts"
import { begin, credit, hash, reference, takeFollowUp, type Flag } from "../timeline/activity.ts"
import { keepFixes, stage, type Candidate } from "../timeline/samples.ts"
import { trace, tracing, eventFields } from "../timeline/trace.ts"
export { runHook } from "../session/runtime.ts"
export { discardPending } from "../timeline/activity.ts"

export async function check(event: { session_id?: string; stop_hook_active?: boolean }) {
  const session = typeof event.session_id === "string" && event.session_id ? hash(event.session_id) : null
  const followUp = Boolean(event.stop_hook_active)
  const pending = followUp && session ? takeFollowUp(session) : undefined
  if (followUp && !pending?.length) return
  const versions = new Set(pending?.map(f => f.version))
  const originals = new Map(pending?.map(f => [f.key, f]))
  const candidates: Candidate[] = []
  const passed: (Candidate & { rule: string })[] = []

  const run = Effect.gen(function*() {
    const policies = yield* loadPolicies(".lint-anything/rules")
    const model = yield* DecisionModel
    const versionOf = (policy: Policy) => hash(JSON.stringify([policy, model.target.cacheKey]))
    const rules = followUp ? policies.filter(p => versions.has(versionOf(p))) : policies
    return yield* lintWith(rules, defaultThreshold, (policy, items, findings) => {
      if (tracing()) trace("artifact", { rule: policy.name, version: versionOf(policy), selector: policy.select,
        threshold: defaultThreshold, findings, followUp })
      const violation = findings.some(f => f.verdict === "violation")
      const review = findings.some(f => f.verdict === "review" || f.verdict === "inconclusive")
      const flags: Flag[] = []
      const fixed: string[] = []
      // No matching work for a clean rule on the ordinary Stop path.
      if (!session || (!followUp && !violation)) return { violation, review, flags, fixed }
      const version = versionOf(policy)
      const keys = findings.map(f => hash(JSON.stringify([version, f.item, f.path])))
      const counts = new Map<string, number>()
      for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1)
      const locations = new Map<string, number>()
      for (const [i, f] of findings.entries()) {
        const key = keys[i]!
        if (followUp) {
          const original = originals.get(key)
          if (original && counts.get(key) === 1 && f.verdict === "pass" && hash(items[i]!.text) !== original.fingerprint) {
            fixed.push(policy.name)
            if (original.preview) passed.push({ flag: original, rule: policy.name, item: items[i]!, reason: policy.criteria.true })
          }
        } else if (f.verdict === "violation") {
          const location = f.path && f.lines ? f.path + ":" + f.lines.join("-") : f.item
          const ref = reference(policy.name, location)
          locations.set(ref, (locations.get(ref) ?? 0) + 1)
          if (counts.get(key) === 1) {
            const flag = { version, key, fingerprint: hash(items[i]!.text), reference: ref }
            flags.push(flag)
            if (candidates.length < 12 && f.path && f.lines) {
              candidates.push({ flag, item: items[i]!, reason: policy.criteria.true })
            }
          }
        }
      }
      return { violation, review, flags: flags.filter(f => locations.get(f.reference) === 1), fixed }
    })
  }).pipe(Effect.provide(DecisionModel.layer(".lint-anything/cache")), Effect.provide(BunServices.layer))

  // Leave room in the 120-second host budget for the combined reply.
  const results = await Effect.runPromise(run.pipe(Effect.timeout("110 seconds")))
    .catch(error => {
      killRunningSelectors()
      throw error
    })
  if (followUp) {
    const owner = credit(results.flatMap(r => r.fixed))
    if (owner) {
      eventFields({ fixes: results.flatMap(r => r.fixed) })
      keepFixes(owner, passed)
    }
    return
  }
  let token
  try {
    if (session) {
      const flags = results.flatMap(r => r.flags)
      stage(candidates.filter(c => flags.includes(c.flag)))
      token = begin(session, flags)
    }
  } catch {
    // Metrics are best effort. Storage failures must never suppress a lint finding.
  }
  return { violation: results.some(r => r.violation), review: results.some(r => r.review), token }
}

for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const) {
  process.once(signal, () => {
    killRunningSelectors()
    process.kill(process.pid, signal)
  })
}
