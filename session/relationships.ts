import { answered, check, route } from "./detector.ts"
import type { Subject } from "./learning.ts"
import { compare, type Ask } from "./model.ts"
import { scopeOf } from "./graph-evidence.ts"
import type { Proposal } from "./learning-store.ts"
import type { Event, Rule } from "./types.ts"
import { trace } from "../src/trace-scope.ts"

// Standalone conditions often supply the entire subject of a child.
// Preserve shared ancestors once, along with the edges that disambiguate them.
export function practiceScopeOf(rule: Rule, rules: Map<string, Rule>) {
  if (!rule.parents?.length && !rule.when) return rule.match
  return JSON.stringify(scopeOf(rule,rules))
}

const outcomes = ["duplicate","corroboration","expansion","refinement","separate"] as const
type Relationship = typeof outcomes[number] | "withhold" | "uncertain"

// Only a proposed comparison. No model result here is evidence or consent.
// Revisit undecided dimensions only if the first pass cannot choose an outcome.
export async function relationship(human: string, subject: Subject, ask: Ask,
  annotations?: Event["annotations"], clarify = true): Promise<Relationship> {
  const { principle, match:scope } = subject
  if (!scope || subject.closed) return "uncertain"
  const turn = JSON.stringify({human,principle,scope,annotations})
  const facts = [subject.active || subject.supported ? "active" : "pending"]
  const assess = (provider:Ask) => route("practice-relationship",provider,{turn},facts)
  const first = await assess(ask)
  const outcome = outcomes.find(first.has)
  if (outcome) return outcome
  const ids = ["method","expands","changes","withdrawn"]
  const scores = ids.map(id=>first.score(id))
  const unresolved = ids.filter((_,i)=>scores[i]!>.2 && scores[i]!<.8)
  if (clarify && unresolved.length && (scores[3]??1)<.8 && (scores[0]??0)>.2) {
    const answers = await ask(turn,unresolved.map(id=>check("practice-clarify",id)))
    for (const [i,id] of unresolved.entries()) scores[ids.indexOf(id)] = answers[i]
    const final = await assess(answered(ids.map(id=>check("practice-relationship",id)),scores))
    const selected = outcomes.find(final.has)
    if (selected) return selected
  }
  return (scores[3]??1)>.2 ? "withhold" : "uncertain"
}

// When the same message asks for another step, confirm whether it
// actually changes this method. The same determination binds recording.
async function attribute(human:string,subject:Subject,ask:Ask,annotations?:Event["annotations"]) {
  const {principle,match:scope}=subject
  const decision=await route("practice-attribution",ask,{turn:JSON.stringify({human,annotations,principle,scope})})
  const result:Relationship = decision.has("inside") ? "refinement" :
    decision.has("expansion") ? "expansion" : decision.has("equivalent")
    ? (subject.active || subject.supported ? "duplicate" : "corroboration") : "uncertain"
  return {result,separate:decision.has("separate")}
}

// A whole-list novelty decision cannot identify the affected rule.
// Compare only plausible matches with their own conditions, in isolation.
export async function relatedPractices(human:string, choices:Subject[], ask:Ask, annotations?:Event["annotations"], multiple=false) {
  const open = choices.filter(s=>!s.closed && s.match)
    .sort((a,b)=>a.principle < b.principle ? -1 : a.principle > b.principle ? 1 : 0)
  // Preserve quoted context in the indexed convention comparison.
  // Direct requests can name the same action under a different trigger.
  const scores = annotations===undefined ? await compare(ask,open,16,batch=>[
    JSON.stringify({human,known:batch.map(({principle},item)=>({item,principle}))}),
    batch.map((_,i)=>check("comparison","related",i))
  ]) : await compare(ask, open, 32, batch=>[
    JSON.stringify({latest:human,annotations,
      subjects:batch.map(({principle},index)=>({index,principle}))}),
    batch.map((_,i)=>check("comparison","same",i))
  ])
  // An uncertain resemblance to an active instruction must not suppress
  // unrelated feedback or suggest editing the rule. The joint novelty
  // check still considers every active instruction. Pending proposals get
  // an individual comparison even on a weaker hit before granting support.
  const related = open.filter((subject,i)=>subject.active ? scores[i]!>=.8 : scores[i]!>.2)
  const rows = await Promise.all(related.map(async subject=>({
    subject, result:await relationship(human,subject,ask,annotations)
  })))
  const matched = rows.filter(row=>row.result!=="separate")
  // A second instruction elsewhere in a compound request is not a
  // modification of the first. Bind the new step to its specific target.
  let sibling = false
  if (matched.length>1 || multiple) await Promise.all(matched.map(async row=>{
    if (row.result!=="refinement") return
    const checked=await attribute(human,row.subject,ask,annotations)
    row.result=checked.result
    // An unresolved scope stays unresolved. The separate method goes
    // through the existing quotation check on the intact human fields.
    if (matched.length===1 && checked.separate) sibling=true
  }))
  for (const {subject,result} of rows)
    trace("learning",{family:"session",rule:subject.id,action:result})
  return {matched,sibling}
}

export function proposalScope(p:Proposal) {
  const scopes = [...new Set(p.evidence.map(e=>e.scope))]
  return scopes.length<=1 ? scopes[0] : JSON.stringify(scopes)
}

// Recheck the passage and the agent's proposed scope against the current
// proposal. A receipt may predate a revision or a competing first record.
export async function corroborates(subject:Subject, passage:Pick<Event,"text"|"annotations">, scope:string, ask:Ask) {
  if (!passage.text || !subject.match) return false
  const result=await relationship(passage.text,subject,ask,passage.annotations)
  if (result!=="corroboration" && !(result==="refinement" &&
      (await attribute(passage.text,subject,ask,passage.annotations)).result==="corroboration")) return false
  return scope===subject.match ||
    await relationship(subject.principle+" Apply this when: "+scope,subject,ask)==="corroboration"
}
