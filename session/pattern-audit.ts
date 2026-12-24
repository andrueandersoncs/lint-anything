// Full, read-only review of the installed graph. The same obligations are
// checked incrementally for new candidates and structural revisions.
import { withCompatibility } from "./compatibility.ts"
import { examplesFile, read, decodeSuite, verifyTraces } from "./learning-store.ts"
import { reviewEvidence, withModel, type Ask } from "./model.ts"
import { missingContrasts, patternIssues } from "./patterns.ts"
import { placements } from "./placement.ts"
import { DeliveryGap, expectations, quietReport, repairControl, replay, Mismatch, type Defect, type Suites } from "./replay.ts"
import { hash, loadRules, validate } from "./rules.ts"
import type { Host, Rule } from "./types.ts"

export async function savedSuites(rules: Rule[], snapshot = read) {
  const suites: Suites = new Map()
  for (const rule of rules) if (rule.criteria) {
    const saved = await snapshot(examplesFile(rule.id))
    if (!saved) continue
    const cases = decodeSuite(JSON.parse(saved))
    verifyTraces(cases,false)
    suites.set(rule.id,cases)
  }
  return suites
}

// Multi-harness audit, coverage and publication replay the complete graph.
// Use the same deadline as graph repair, including for a cold review.
export const graphReviewTimeout = 600_000

export function withAuditModel<T>(run: (ask:Ask)=>Promise<T>) {
  return withModel((provider,model)=>{
    const evidence = reviewEvidence(provider,!model.includes("+"))
    return run(model.includes("+") ? evidence : withCompatibility(evidence,hash(model),new Map()))
  },graphReviewTimeout)
}

export async function findings(rules:Rule[], suites:Suites, ask:Ask,
  byHost:Awaited<ReturnType<typeof repairControl>>["byHost"]) {
  const reports: {host: Host; failures: Defect[]; proposals: Awaited<ReturnType<typeof placements>>}[] = []
  for (const [host,failed] of byHost) {
    reports.push({host,failures:[...failed.values()].flatMap(rows=>[...rows.values()]),
      proposals:await placements(rules,suites,failed,ask,host)})
  }
  // A single label can expose the same mistake in several harnesses.
  // Keep different outcomes separate and retain the responsible hosts.
  function group<T extends object>(select:(report:typeof reports[number])=>T[]) {
    const rows = new Map<string,T & {hosts:Host[]}>()
    for (const report of reports) for (const item of select(report)) {
      const key = JSON.stringify(item)
      const row = rows.get(key)
      if (row) row.hosts.push(report.host)
      else rows.set(key,{...item,hosts:[report.host]})
    }
    return [...rows.values()]
  }
  return {failures:group(r=>r.failures), proposals:group(r=>r.proposals)}
}

export async function audit() {
  const rules = await loadRules()
  validate(rules)
  const suites = await savedSuites(rules)
  const labels = expectations(suites,rules)
  const gaps = missingContrasts(rules,rules,labels)
  const missing = rules.filter(r=>r.criteria && !suites.get(r.id)?.length).map(r=>r.id)
  await withAuditModel(async ask=>{
    const patterns = await patternIssues(rules,rules,ask)
    const report = quietReport()
    const control = await repairControl(rules,suites,ask,report)
    const {gaps:ungraded,unwanted} = control.coverage
    const {failures,proposals} = await findings(rules,suites,ask,control.byHost)
    try {
      await replay(rules,suites,ask,report,"Audit",{before:control.before})
    } catch (error) {
      // A shared prefix may fail the same peer label in several suites.
      // Report its unique cause even when the raw mismatch count is higher.
      if (!(error instanceof Mismatch) || !control.byHost.get("codex")!.size) throw error
    }
    console.log(JSON.stringify({patterns, missing, gaps, ungraded, unwanted, failures,
      ...proposals.length && {proposals}},null,2))
    if (ungraded.length) throw new DeliveryGap("Graph audit",ungraded)
    if (patterns.length || gaps.length || missing.length || unwanted.length || failures.length)
      throw Error("Graph audit found unresolved cases. Supply independent contrasts and review the affected paths.")
  })
}
