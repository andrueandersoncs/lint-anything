import { BunServices } from "@effect/platform-bun"
import { Effect } from "effect"
import { DecisionModel } from "../src/decision-model.ts"
import { defaultThreshold, lintWith } from "../src/lint.ts"
import type { Policy } from "../src/policy.ts"
import { killRunningSelectors } from "../src/select.ts"
import { begin, credit, discardPending, hash, reference, takeFollowUp, type Flag } from "../timeline/activity.ts"
import { withCache, hold } from "../timeline/private-cache.ts"
import { keepFixes, stage, type Candidate } from "../timeline/samples.ts"
import { trace, tracing, eventFields } from "../timeline/trace.ts"
import { runHook, type ProjectLoader } from "../session/runtime.ts"
import { projectNodes, validate } from "../session/rules.ts"
import type { Decision } from "../session/types.ts"
import { withModel } from "../session/model.ts"
import { loadProjectRules, policyVersion } from "./project-rules.ts"

export const runStop = () => runHook("stop", undefined, bind)

// Bind local selectors once. Neither a model answer nor replay input can
// supply a command. Rechecks also require the original graph and item.
const bind: ProjectLoader = async (hook, rules, standalone) => {
  const session = hook.session ? hash(hook.session) : undefined
  const followUp = !!hook.followUp
  if (!followUp) discardPending(hook.session)
  const pending = followUp && session ? takeFollowUp(session) : undefined
  if (followUp && !pending?.length) return
  const policies = (await loadProjectRules()).filter(p => !standalone || !(p.match || p.parents?.length))
  const nodes = projectNodes(policies, standalone)
  if (!nodes.length) return
  const versions = validate([...rules, ...nodes])
  const versionOf = (policy: Policy, model: string) => policyVersion(policy, model, versions)
  // A continuation may only reach previously reported, unchanged leaves.
  // Filter before asking any match questions, including the shared parent.
  const allowed = new Set(pending?.map(f => f.version))
  const eligible = pending ? await withModel(async (_, key) =>
    policies.filter(p => allowed.has(versionOf(p, key)))) : policies
  if (!eligible.length) return
  const byName = new Map(eligible.map(p => [p.name, p]))
  return {
    nodes: pending ? projectNodes(eligible, standalone) : nodes,
    versions: model => Object.fromEntries(eligible.map(p => [p.name, versionOf(p, model)])),
    select: async leaves => {
      const bindings = leaves.map(d => byName.get(d.project!)!)
      return check(bindings, leaves, versionOf, standalone, session, pending)
    }
  }
}

async function check(policies: Policy[], leaves: Decision[], version: (policy: Policy, model: string) => string,
  standalone: boolean, session?: string, pending?: Flag[]) {
  const followUp = !!pending
  const versions = new Set(pending?.map(f => f.version))
  const decisions = new Map(leaves.map(d => [d.project, d]))
  const originals = new Map(pending?.map(f => [f.key, f]))
  const proofs = new Map<Flag, {rule:string, text:string}>()
  const candidates: Candidate[] = []
  const passed: (Candidate & { rule: string })[] = []

  const run = Effect.gen(function*() {
    const model = yield* DecisionModel
    const versionOf = (policy: Policy) => version(policy, model.target.cacheKey)
    const rules = followUp ? policies.filter(p => versions.has(versionOf(p))) : policies
    return yield* lintWith(rules, defaultThreshold, (policy, items, findings) => {
      if (tracing()) trace("artifact", { rule: policy.name, version: versionOf(policy), selector: policy.select,
        threshold: defaultThreshold, findings, followUp })
      const violation = findings.some(f => f.verdict === "violation")
      const review = findings.some(f => f.verdict === "review" || f.verdict === "inconclusive")
      const decision = decisions.get(policy.name)!
      decision.verdict = violation ? "violation" : review || !findings.length ? "inconclusive" : "pass"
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
            const flag: Flag = { version, key, fingerprint: hash(items[i]!.text), reference: ref, standalone }
            if (!items[i]!.media?.length) proofs.set(flag, {rule:policy.name, text:items[i]!.text})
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
  return () => {
    let token
    try {
      if (followUp) {
        const fixed = results.flatMap(r => r.fixed)
        const owner = credit(fixed)
        if (owner) {
          for (const name of fixed) {
            const decision = decisions.get(name)!
            if (decision.verdict === "pass") decision.resolves = true
          }
          eventFields({ fixes: fixed })
          keepFixes(owner, passed)
        }
      } else if (session) {
        const flags = results.flatMap(r => r.flags)
        stage(candidates.filter(c => flags.includes(c.flag)))
        if (flags.length) withCache("create", db => {
          for (const flag of flags) {
            const proof = proofs.get(flag)
            if (proof) flag.proof = hold(db, session + flag.key, proof, 30 * 60_000)
          }
        })
        token = begin(session, flags)
      }
    } catch {
      // Storage failures must never suppress a lint finding.
    }
    if (!followUp) return { review: results.some(r => r.review), token }
  }
}

for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const) {
  process.once(signal, () => {
    killRunningSelectors()
    process.kill(process.pid, signal)
  })
}
