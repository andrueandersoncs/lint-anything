// Full, read-only review of the installed graph. The same obligations are
// checked incrementally for new candidates and structural revisions.
import { withCompatibility } from "./compatibility.ts"
import { examplesFile, read, decodeSuite, verifyTraces } from "./learning-store.ts"
import { reviewEvidence, withModel } from "./model.ts"
import { missingContrasts, patternIssues } from "./patterns.ts"
import { placements } from "./placement.ts"
import { expectations, quietReport, repairControl, replay, Mismatch, type Suites } from "./replay.ts"
import { hash, loadRules, validate } from "./rules.ts"
import type { Rule } from "./types.ts"

export async function savedSuites(rules: Rule[]) {
  const suites: Suites = new Map()
  for (const rule of rules) if (rule.criteria) {
    const saved = await read(examplesFile(rule.id))
    if (!saved) continue
    const cases = decodeSuite(JSON.parse(saved))
    verifyTraces(cases,false)
    suites.set(rule.id,cases)
  }
  return suites
}

export async function audit() {
  const rules = await loadRules()
  validate(rules)
  const suites = await savedSuites(rules)
  const labels = expectations(suites,rules)
  const gaps = missingContrasts(rules,rules,labels)
  const missing = rules.filter(r=>r.criteria && !suites.get(r.id)?.length).map(r=>r.id)
  await withModel(async(provider,model)=>{
    const evidence = reviewEvidence(provider,!model.includes("+"))
    const ask = model.includes("+") ? evidence : withCompatibility(evidence,hash(model),new Map())
    const patterns = await patternIssues(rules,rules,ask)
    const report = quietReport()
    const ungraded: {suite:string; example:number; step:number; instruction:string}[] = []
    const control = await repairControl(rules,suites,ask,report)
    const failures = [...control.failures.values()].flatMap(rows=>[...rows.values()])
    const proposals = await placements(rules,suites,control.failures,ask)
    try {
      await replay(rules,suites,ask,report,"Audit",{before:control.before},undefined,(key,sent,suite,trace,step)=>{
        const expected = labels.get(key)!
        for (const instruction of sent) if (!expected.has(instruction))
          ungraded.push({suite,example:suites.get(suite)!.indexOf(trace)+1,step,instruction})
      })
    } catch (error) {
      // A shared prefix may fail the same peer label in several suites.
      // Report its unique cause even when the raw mismatch count is higher.
      if (!(error instanceof Mismatch) || !failures.length) throw error
    }
    console.log(JSON.stringify({patterns, missing, gaps, ungraded, failures,
      ...proposals.length && {proposals}},null,2))
    if (patterns.length || gaps.length || missing.length || failures.length)
      throw Error("Graph audit found unresolved cases. Supply independent contrasts and review the affected paths.")
  },120_000)
}
