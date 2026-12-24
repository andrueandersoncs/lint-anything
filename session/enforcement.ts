import type { Question } from "../src/decision-model.ts"
import { comparePublication } from "./question-order.ts"
import { scenarioOrder } from "./batch.ts"
import type { Ask } from "./model.ts"
import { localInput, scenarioQuestion } from "./scenario.ts"
import { turnStart, type Event, type Host, type Guard, type Rule } from "./types.ts"

// A previous observation can affect eligibility, but it cannot consume
// a new delivery's evidence handle on behalf of an earlier event.
export function observesSignals(g?: Guard, current?: string): boolean {
  if (!g) return false
  if ("any" in g) return g.any.some(child => observesSignals(child,current))
  if ("all" in g) return g.all.some(child => observesSignals(child,current))
  if ("after" in g) return !current && observesSignals(g.after)
  return "signal" in g && (!current || g.signal === current)
}

export interface EnforcementStep {
  label: string
  result: "yes" | "no" | "unknown" | "skipped"
  detail?: string
  score?: number
  check?: string
  children?: EnforcementStep[]
}

export const yes = (p?: number, threshold = 0.8) => p !== undefined && p >= threshold
// Keep the exact production boundary. In particular 1 - 0.8 rounds below 0.2.
export const no = (p?: number, threshold = 0.8) => p !== undefined &&
  (threshold === 0.8 ? p <= 0.2 : 1 - p >= threshold)

export function describeGuard(g: Guard): string {
  if ("all" in g) return "(" + g.all.map(describeGuard).join(" and ") + ")"
  if ("any" in g) return "(" + g.any.map(describeGuard).join(" or ") + ")"
  if ("after" in g) return "after an earlier event matching " + describeGuard(g.after)
  if ("match" in g) return g.match
  if ("signal" in g) return "Observed " + g.signal
  if ("event" in g) return ({ prompt:"User message", request:"Tool proposal", result:"Tool result", stop:"Final response" })[g.event]
  if ("tool" in g) return "Tool is " + g.tool
  if ("operation" in g) return "Recorded operation is “" + g.operation + "”"
  return g.success ? "Tool succeeded" : "Tool failed"
}

export function fact(label: string, holds: boolean, detail?: string): EnforcementStep {
  return { label, result: holds ? "yes" : "no", detail }
}

export function scored(label: string, q: Question, score?: number, threshold?: number): EnforcementStep {
  return { label, result: yes(score, threshold) ? "yes" : no(score, threshold) ? "no" : "unknown",
    score, check: q.instructions }
}

// Use the same three-valued logic for learned conditions and mandatory
// runtime constraints. Only a confirmed path may produce a consequence.
export function combine(label: string, children: EnforcementStep[], any = false): EnforcementStep {
  const decisive = any ? "yes" : "no", opposite = any ? "no" : "yes"
  const result = children.some(c => c.result === decisive) ? decisive :
    children.every(c => c.result === opposite) ? opposite : "unknown"
  return { label, result, children }
}

// Compile against this event and, for 'after', strictly earlier positions.
// A nested sequence shares subproblems by (condition, position). Memoization
// is local to one assessment and never carries a verdict across events.
type Predicate = { rule: Rule; label: string; match: string; index: number; question?: Question }
function plan(rule: Rule, guard: Guard, events: Event[], start: number,
  requests?: Map<string, Predicate>, threshold?: number,
  answers?: Map<string, number | undefined>) {
  const id = rule.id
  const cache = new Map<Guard, Map<number, EnforcementStep>>()
  function at(g: Guard, i: number): EnforcementStep {
    let row = cache.get(g)
    if (!row) cache.set(g, row = new Map())
    const saved = row.get(i)
    if (saved) return saved
    const step = evaluate(g, i)
    row.set(i, step)
    return step
  }
  function evaluate(g: Guard, i: number): EnforcementStep {
    const event = events[i]!
    if ("signal" in g) return fact(describeGuard(g), !event.incomplete && !!event.signals?.includes(g.signal))
    if ("event" in g) return fact(describeGuard(g), event.kind === g.event)
    if ("tool" in g) return fact(describeGuard(g), event.tool === g.tool)
    if ("operation" in g) {
      // Compare only the reduced operation. Neither a user quoting a command
      // nor an agent claiming to have run it counts as a tool event.
      const label = describeGuard(g)
      if (event.kind !== "request" && event.kind !== "result") return fact(label, false)
      if (event.incomplete || !event.text) return { label, result:"unknown", detail:"Missing operation" }
      return fact(label, event.text === g.operation)
    }
    if (event.kind === "result" && event.success === undefined && ("success" in g || "match" in g))
      return { label:describeGuard(g), result:"unknown", detail:"Missing operation outcome" }
    if ("success" in g) return fact(describeGuard(g), event.kind === "result" && event.success === g.success)
    if ("match" in g) {
      if (!requests) throw Error("Use match for semantic questions, never when.")
      const key = JSON.stringify([id,i,g.match])
      // Use session offsets to locate the original witness locally. Only
      // events that survive structural evaluation get a wire position.
      if (!answers) {
        requests.set(key,{rule,label:`Guard [${id}]`,match:g.match,index:i})
        return { label:g.match, result:"unknown", check:key }
      }
      const question = requests.get(key)?.question
      if (!question) return { label:g.match, result:"skipped" }
      return scored(g.match, question, answers.get(key), threshold)
    }
    if ("after" in g) {
      // Keep just the witness (or a representative uncertainty) in the
      // graph. The model inspector retains every question actually asked.
      const earlier: EnforcementStep[] = []
      for (let j = i - 1; j >= start; j--) {
        const step = at(g.after, j)
        if (step.result === "yes") return { label: "Earlier in this turn", result: "yes",
          detail: "Event " + (j + 1), children: [step] }
        earlier.push(step)
      }
      const index = earlier.findIndex(step => step.result === "unknown")
      if (index < 0) {
        if (earlier.some(step => step.result === "skipped")) return { label:"Earlier in this turn", result:"skipped" }
        return fact("Earlier in this turn", false, "No earlier event matched “" + describeGuard(g.after) + "”.")
      }
      return { label: "Earlier in this turn", result: "unknown", detail: "Event " + (i - index),
        children: answers ? [earlier[index]!] : earlier }
    }
    const any = "any" in g
    return combine(any ? "Any condition" : "All conditions", (any ? g.any : g.all).map(child => at(child, i)), any)
  }
  return at(guard, events.length - 1)
}

// Branch entry has no access to the provider. Share the structural
// evaluator with enforcement, including three-valued temporal checks.
export function entryConditions(rules:Rule[], events:Event[]) {
  const start = turnStart(events)
  const checks = new Map<string,EnforcementStep>()
  for (const rule of rules) if (rule.when) checks.set(rule.id,plan(rule,rule.when,events,start))
  return checks
}

// Each earlier predicate has to be observed while its event is current.
// Structural conditions (tool, outcome, event kind) remain local. A later
// guard can read the score but cannot send the earlier event again.
export type GuardScores = Map<string,number|null>

// Collect semantic observations for each nested after clause. Structural
// facts already live on the event. Nested temporal tests have their own
// witnesses and must not cause duplicate provider questions.
export function earlierGuards(rules: Rule[]) {
  const witnesses: Rule[] = []
  function visit(rule: Rule, guard: Guard): boolean {
    if ("after" in guard) {
      if (visit(rule, guard.after)) witnesses.push({...rule, enforce:guard.after})
      return false
    }
    if ("all" in guard || "any" in guard) {
      let semantic = false
      for (const term of "all" in guard ? guard.all : guard.any) {
        if (visit(rule,term)) semantic = true
      }
      return semantic
    }
    return "match" in guard
  }
  for (const rule of rules) if (rule.enforce) visit(rule,rule.enforce)
  return witnesses
}

// Prefixes with a shared parent must never mutate a sibling's evidence.
// Both live traversal and isolated optimization record each score on the
// event it describes, even if the instruction is not yet applicable.
export async function observeEarlier(witnesses: Rule[], events: Event[], ask: Ask,
  previous?: Iterable<[string,number|null]>, threshold?: number, host?:Host) {
  const retained:GuardScores = new Map(turnStart(events)===events.length-1 ? [] : previous)
  await guardChecks(witnesses,events,ask,threshold,retained,true,host)
  return retained
}

// Resolve structural checks first. Batch only questions on the same event.
// Earlier semantic observations must already be present in the graph.
// A missing observation is inconclusive. Never reconstruct it from prior messages.
export async function guardChecks(rules: Rule[], events: Event[], ask: Ask, threshold?: number,
  retained?: GuardScores, observing = false, host?:Host) {
  const start = turnStart(events)
  const requests = new Map<string,Predicate>()
  const evaluate = (answers?: Map<string, number | undefined>) =>
    rules.map(rule => [rule.id, plan(rule, rule.enforce!, events, start, requests, threshold, answers)] as const)
  const roots = evaluate()
  if (!requests.size) return new Map(roots)
  const needed = new Set<string>()
  const seen = new Set<EnforcementStep>()
  function collect(step: EnforcementStep) {
    if (seen.has(step) || step.result !== "unknown") return
    seen.add(step)
    if (step.check) needed.add(step.check)
    step.children?.forEach(collect)
  }
  roots.forEach(([,step])=>collect(step))
  const answers = new Map<string, number | undefined>()
  const keys:string[] = []
  for (const key of needed) {
    const entry = requests.get(key)!
    entry.question = scenarioQuestion(entry.match,entry.label)
    if (entry.index < events.length-1 || retained?.has(key)) {
      answers.set(key,retained?.get(key) ?? undefined)
      continue
    }
    keys.push(key)
  }
  if (keys.length) {
    keys.sort((a,b)=>comparePublication(requests.get(a)!.rule,requests.get(b)!.rule) ||
      scenarioOrder(requests.get(a)!.question!.instructions,requests.get(b)!.question!.instructions))
    const scores = await ask(localInput(events.at(-1)!,host), keys.map(key=>requests.get(key)!.question!))
    keys.forEach((key,i)=>{
      answers.set(key,scores[i])
      if (observing) retained!.set(key,scores[i] ?? null)
    })
  }
  return new Map(evaluate(answers))
}
