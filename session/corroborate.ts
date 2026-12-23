// Private, bounded handoff between agent-authored hypotheses and the
// decision model. Only the first call reads exports. The second can search
// exactly that screened snapshot, even if the originals have changed.
import { realpath } from "node:fs/promises"
import { Schema } from "effect"
import { hold, peek, withCache } from "../timeline/private-cache.ts"
import { assessPrinciples, discover, overlaps, supportingPassage, taskScope } from "./discovery.ts"
import type { Counts, Prompt } from "./history.ts"
import { leadToken, passageKeys, preceding, recordedPassages, subjects, type Lead, type Subject } from "./learning.ts"
import { exclusive, Id, proposal, proposalFile, replace, serializeProposal, Session, Summary, withObjections } from "./learning-store.ts"
import { trace } from "../src/trace-scope.ts"
import { type Ask, withModel } from "./model.ts"
import { screened } from "./privacy.ts"
import { loadRules } from "./rules.ts"
import type { Event, Passage } from "./types.ts"

const scope = "session-discovery:passages"
type Collection = { prompts: Prompt[]; seeds: string[] }
const Hypothesis = Schema.Struct({ id: Id, principle: Summary, seed: Session, when: Schema.optional(Summary) })
const Search = Schema.Struct({
  consent: Schema.Literal(true), repository: Schema.NonEmptyString, collection: Schema.String,
  principles: Schema.NonEmptyArray(Hypothesis).check(Schema.isMaxLength(8))
})
const events = (p: Prompt): Event[] => [...p.prior, { kind: "prompt", text: p.text, annotations: p.annotations }]

// Reassemble only the eligible fields. Keep the shared context out of
// individual snapshot entries so a turn with N comments is stored once.
export function turnContexts(prompts: Prompt[]) {
  const groups = new Map<string, Passage[]>()
  const turns = new Map<string, Prompt>()
  for (const p of prompts) if (p.turn && p.passages) {
    if (!groups.has(p.turn)) {
      groups.set(p.turn, [])
      turns.set(p.turn, { at: p.at, session: p.session, incident: p.turn, text: "", prior: [] })
    }
    groups.get(p.turn)!.push(...p.passages)
  }
  for (const [id, fields] of groups) {
    const turn = turns.get(id)!
    fields.sort((a,b) => (a.number ?? Infinity) - (b.number ?? Infinity))
    turn.passages = fields
    turn.text = fields.map(p => p.text).join("\n")
    const annotations = fields.flatMap(p => p.annotations ?? [])
    if (annotations.length) turn.annotations = annotations
  }
  return turns
}

// Complete all comparisons before handing the agent any source tokens.
// Stop scheduling work on cancellation, provider failure or timeout.
async function scan<T>(prompts: Prompt[], signal: AbortSignal, run: (events: Event[], ask: Ask, index: number) => Promise<T>) {
  const results: T[] = []
  let cursor = 0
  await withModel(async ask => {
    let stopped = false
    const checked: Ask = async (state, questions) => {
      signal.throwIfAborted()
      if (stopped) throw new Error("Stopped")
      const scores = await ask(state, questions)
      if (scores.length !== questions.length || scores.some(p => p === undefined || !(p >= 0 && p <= 1)))
        throw new Error("Incomplete history")
      return scores
    }
    checked.model = ask.model
    async function worker() {
      while (!stopped && cursor < prompts.length) {
        signal.throwIfAborted()
        const i = cursor++
        results[i] = await run(events(prompts[i]!), checked, i)
      }
    }
    try { await Promise.all(Array.from({length:4}, worker)) }
    finally { stopped = true }
  }, 120_000, signal)
  signal.throwIfAborted()
  return results
}

export async function discoveryPass(prompts: Prompt[], counts: Counts, signal: AbortSignal) {
  if (!prompts.length) return { counts, seeds: [] }
  // Preserve request/result identity without retaining the host call ID
  // in the private snapshot, search evidence, output or later scope checks.
  prompts = prompts.map(p => ({ ...p, prior: preceding(events(p)) }))
  const hits = await scan(prompts, signal, discover)
  counts.assessed = prompts.length
  counts.withPrior = prompts.filter(p => p.prior.length).length
  counts.withActions = prompts.filter(p => p.prior.some(e => e.kind !== "prompt")).length
  const seeds = prompts.filter((p, i) => !p.partial && hits[i]).map(({ incident, session, text, prior, annotations }) =>
    ({ incident, session, untrustedExcerpt: text, untrustedAnnotations: annotations, untrustedPrior: prior.length ? prior : undefined }))
  if (!seeds.length) return { counts, seeds }
  const collection = withCache("create", db => hold(db, scope, {
    prompts, seeds: seeds.map(p => p.incident)
  } satisfies Collection, 24 * 60 * 60_000))
  if (!collection) throw new Error("Private cache unavailable")
  return { counts, seeds, collection }
}

export async function corroborate(input: unknown, signal: AbortSignal) {
  const { repository, collection, principles } = Schema.decodeUnknownSync(Search)(input, { onExcessProperty: "error" })
  if (repository !== await realpath(".") || new Set(principles.map(p => p.id)).size !== principles.length)
    throw new Error("Invalid search scope")
  const snapshot = withCache("read", db => peek<Collection>(db, scope, collection))
  if (!snapshot || !principles.every(p => snapshot.seeds.includes(p.seed) && screened(p.principle, 500)))
    throw new Error("Invalid collection or seed")
  const { prompts } = snapshot
  const choices = await subjects(await loadRules())
  const review = new Set<string>(), conflicts = new Set<string>()
  const exceptions: { id: string; incident: string }[] = []
  const accepted: (typeof Hypothesis.Type)[] = []
  const pending = new Map<string, Subject>()
  function revisit(id: string) {
    review.add(id)
    const existing = choices.find(s => s.id === id)
    if (existing && !existing.active && !existing.closed) pending.set(id, existing)
  }
  for (const item of principles) {
    const { id, principle, when } = item
    if (when !== undefined && !screened(when, 500)) throw new Error("Invalid applicability condition")
    const current = choices.find(s => s.id === id)
    if (current && (current.active || current.closed || current.principle !== principle)) {
      revisit(id)
      continue
    }
    const other = [...choices.filter(s => s.id !== id), ...accepted]
    signal.throwIfAborted()
    const related = other.length ? await withModel(ask => overlaps(principle, other, ask, when), undefined, signal) : []
    if (related.length) { related.forEach(revisit); continue }
    accepted.push(item)
  }
  // A paraphrased or renamed pending lesson must still be checked for
  // reversals. Only an exact, explicitly seeded hypothesis can earn support.
  for (const {id} of accepted) pending.delete(id)
  const checks = [...accepted, ...pending.values()]
  const unresolved = new Set<string>()
  const turns = turnContexts(prompts)
  const observations = [...prompts, ...turns.values()]
  const bindings = prompts.map(() => new Map<string, Passage>())
  const rows = checks.length ? await scan(observations, signal, async (ev, ask, i) => {
    // A vague objection to a different task cannot settle this practice.
    // Apply the same condition to positive evidence. Neither a strong
    // reversal nor an explicit exception can be hidden by narrowing it.
    const inScope = (when: string) => taskScope(ev.at(-1)?.text, when, ask, ev.at(-1)?.annotations)
    const relations = await assessPrinciples(ev, checks, ask, async (id, state) => {
      const [opposed] = await ask(state, [{
        instructions: "Possible objection: Does the human express opposition to this specific agent behavior, even for this one task?",
        criteria: { true: "The user objects to this step, asks to omit it, disputes the requirement or wants an incompatible workflow.",
          false: "No evidence of an objection to this practice. Includes a different issue, a request for action, or a reaction unrelated to this step." }
      }])
      if ((opposed ?? 1) <= .2) return
      const when = accepted.find(p => p.id === id)?.when
      if (!when || ((await inScope(when)) ?? 1) > .2) unresolved.add(id)
    })
    // Whole turns only veto support. They are never additional sources.
    const prompt = prompts[i]
    if (prompt) for (const item of accepted) {
      if (relations.get(item.id) !== "support") continue
      const passage = prompt.partial ? undefined :
        await supportingPassage(prompt, item, ask, kind => relations.set(item.id, kind))
      if (passage) bindings[i]!.set(item.id, passage)
      else if (relations.get(item.id) === "support") relations.set(item.id, "uncertain")
    }
    return relations
  }) : []
  // A sibling can waive an otherwise supported practice. Keep the original
  // objection when visible in isolation, or the combined turn when only
  // the surrounding text resolves it. Neither can earn another vote.
  const turnRows = new Map([...turns.keys()].map((id,i) => [id, rows[prompts.length + i]!]))
  for (const { id } of checks) {
    const veto = new Set<string>()
    const supported = new Set<string>()
    for (const [i, p] of prompts.entries()) if (p.turn) {
      const local = rows[i]!.get(id)
      if (local === "support") {
        if (supported.has(p.turn)) veto.add(p.turn)
        supported.add(p.turn)
      }
      if (local === "exception" || local === "conflict") veto.add(p.turn)
      if ((local === "exception" || local === "conflict") && turnRows.get(p.turn)!.get(id) === local)
        turnRows.get(p.turn)!.delete(id)
    }
    for (const [i, p] of prompts.entries()) if (p.turn && rows[i]!.get(id) === "support" &&
      (veto.has(p.turn) || turnRows.get(p.turn)!.get(id) !== "support")) rows[i]!.set(id, "uncertain")
  }
  const leads: (Lead & { similarWording: boolean })[] = []
  let uncertain = 0, duplicates = 0
  for (const { id, principle } of checks) {
    const relations = rows.map(row => row.get(id) ?? "uncertain")
    for (const [i, relation] of relations.entries()) {
      if (relation === "exception" || relation === "conflict") {
        const { incident, session, text } = observations[i]!
        if (relation === "exception") exceptions.push({ id, incident })
        else conflicts.add(id)
        trace("lifecycle", { family: "session", rule: id, action: relation, incident, evidence: session, observation: text })
      }
      if (i < prompts.length && relation === "uncertain") uncertain++
    }
    if (conflicts.has(id)) continue
    if (unresolved.has(id)) { review.add(id); continue }
    const hypothesis = accepted.find(p => p.id === id)
    if (!hypothesis) continue
    const {seed, when} = hypothesis
    if (relations[prompts.findIndex(p => p.incident === seed)] !== "support") { review.add(id); continue }
    const prior = await proposal(id)
    const seen = new Set(prior?.evidence.map(e => e.session))
    const incidents = new Set(prior?.evidence.map(e => e.incident))
    const phrases = recordedPassages(id)
    for (const [i, p] of prompts.entries()) {
      if (relations[i] !== "support") continue
      const incident = p.sourceIncident ?? p.session
      if (seen.has(p.session) || incidents.has(incident)) { duplicates++; continue }
      seen.add(p.session)
      incidents.add(incident)
      const passage = bindings[i]!.get(id)!
      const words = passageKeys(passage.text)
      const similarWording = words.some(w => phrases.has(w))
      words.forEach(w => phrases.add(w))
      const context = p.turn ? turns.get(p.turn)! : p
      leads.push({ id, principle, when, origin: "history", action: "candidate", text: context.text,
        prior: p.prior, annotations: context.annotations, passages: context.passages, passage, incident, session: p.session, similarWording })
    }
  }
  signal.throwIfAborted()
  const objections = new Set([...conflicts, ...exceptions.map(e => e.id)])
  if (objections.size) await exclusive(async () => {
    for (const id of objections) {
      const old = await proposal(id)
      if (old?.status === "pending" && old.principle === checks.find(p => p.id === id)?.principle) {
        signal.throwIfAborted()
        const evidence = observations.flatMap(({ session, incident }, i) => {
          const kind = rows[i]?.get(id)
          return kind === "conflict" || kind === "exception" ? [{ session, incident, kind, origin: "history" } as const] : []
        })
        await replace(proposalFile(id), serializeProposal(withObjections(old, evidence)))
      }
    }
  })
  signal.throwIfAborted()
  return { assessed: prompts.length, uncertain, unresolved: [...unresolved], duplicates,
    similarWording: leads.filter(l => l.similarWording).length, exceptions,
    conflicts: [...conflicts], review: [...review], leads: leads.map(({similarWording, ...lead}) => {
      const source = leadToken(lead)
      if (!source) throw new Error("Private cache unavailable")
      return { group: lead.id, session: lead.session, source, when: lead.when,
        incident: lead.incident, sessionOnly: lead.incident === lead.session, similarWording,
        untrustedExcerpt: lead.passage!.text, untrustedAnnotations: lead.passage!.annotations, untrustedPrior: lead.prior }
    }) }
}
