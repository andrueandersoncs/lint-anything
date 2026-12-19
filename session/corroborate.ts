// Private, bounded handoff between agent-authored hypotheses and the
// decision model. Only the first call reads exports. The second can search
// exactly that screened snapshot, even if the originals have changed.
import { realpath } from "node:fs/promises"
import { Schema } from "effect"
import { hold, peek, withCache } from "../timeline/private-cache.ts"
import { assessPrinciples, discover, overlaps, taskScope } from "./discovery.ts"
import type { Counts, Prompt } from "./history.ts"
import { leadToken, passageKeys, preceding, recordedPassages, subjects, verifyParaphrase, type Lead, type Subject } from "./learning.ts"
import { exclusive, Id, proposal, proposalFile, replace, serializeProposal, Session, Summary, withObjections } from "./learning-store.ts"
import { trace } from "../src/trace-scope.ts"
import { type Ask, withModel } from "./model.ts"
import { screened } from "./privacy.ts"
import { loadRules } from "./rules.ts"
import type { Event } from "./types.ts"

const scope = "session-discovery"
type Collection = { prompts: Prompt[]; seeds: string[] }
const Hypothesis = Schema.Struct({ id: Id, principle: Summary, seed: Session, when: Schema.optional(Summary) })
const Search = Schema.Struct({
  consent: Schema.Literal(true), repository: Schema.NonEmptyString, collection: Schema.String,
  principles: Schema.NonEmptyArray(Hypothesis).check(Schema.isMaxLength(8))
})
const events = (p: Prompt): Event[] => [...p.prior, { kind: "prompt", text: p.text, annotations: p.annotations }]

// Complete all comparisons before handing the agent any source tokens.
// Stop scheduling work on cancellation, provider failure or timeout.
async function scan<T>(prompts: Prompt[], signal: AbortSignal, run: (events: Event[], ask: Ask) => Promise<T>) {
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
        results[i] = await run(events(prompts[i]!), checked)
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
  const seeds = prompts.filter((_, i) => hits[i]).map(({ incident, session, text, prior, annotations }) =>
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
    for (const prompt of prompts)
      verifyParaphrase({ ...prompt, origin: "history", action: "candidate" }, [principle, when])
    const current = choices.find(s => s.id === id)
    if (current && (current.active || current.closed || current.principle !== principle)) {
      revisit(id)
      continue
    }
    const other = [...choices.filter(s => s.id !== id), ...accepted]
    signal.throwIfAborted()
    const related = other.length ? await withModel(ask => overlaps(principle, other, ask), undefined, signal) : []
    if (related.length) { related.forEach(revisit); continue }
    accepted.push(item)
  }
  // A paraphrased or renamed pending lesson must still be checked for
  // reversals. Only an exact, explicitly seeded hypothesis can earn support.
  for (const {id} of accepted) pending.delete(id)
  const checks = [...accepted, ...pending.values()]
  const unresolved = new Set<string>()
  const rows = checks.length ? await scan(prompts, signal, async (ev, ask) => {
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
    for (const {id, when} of accepted) {
      if (when && relations.get(id) === "support" && ((await inScope(when)) ?? 0) < .8)
        relations.set(id, "uncertain")
    }
    return relations
  }) : []
  const leads: Lead[] = []
  let uncertain = 0, duplicates = 0, copied = 0
  for (const { id, principle } of checks) {
    const relations = rows.map(row => row.get(id) ?? "uncertain")
    for (const [i, relation] of relations.entries()) {
      if (relation === "exception") exceptions.push({ id, incident: prompts[i]!.incident })
      if (relation === "conflict") conflicts.add(id)
      if (relation === "exception" || relation === "conflict") {
        const { incident, session, text } = prompts[i]!
        trace("lifecycle", { family: "session", rule: id, action: relation, incident, evidence: session, observation: text })
      }
      if (relation === "uncertain") uncertain++
    }
    if (conflicts.has(id)) continue
    if (unresolved.has(id)) { review.add(id); continue }
    const hypothesis = accepted.find(p => p.id === id)
    if (!hypothesis) continue
    const {seed, when} = hypothesis
    if (relations[prompts.findIndex(p => p.incident === seed)] !== "support") { review.add(id); continue }
    const prior = await proposal(id)
    const seen = new Set(prior?.evidence.map(e => e.session))
    const phrases = recordedPassages(id)
    for (const [i, p] of prompts.entries()) {
      if (relations[i] !== "support") continue
      const words = passageKeys(p.text)
      const repeated = words.some(w => phrases.has(w))
      words.forEach(w => phrases.add(w))
      if (seen.has(p.session) || prior?.evidence.some(e => e.incident === p.incident)) { duplicates++; continue }
      if (repeated) { copied++; review.add(id); continue }
      seen.add(p.session)
      leads.push({ id, principle, when, origin: "history", action: "candidate", text: p.text, prior: p.prior, annotations: p.annotations,
        incident: p.incident, session: p.session })
    }
  }
  signal.throwIfAborted()
  const objections = new Set([...conflicts, ...exceptions.map(e => e.id)])
  if (objections.size) await exclusive(async () => {
    for (const id of objections) {
      const old = await proposal(id)
      if (old?.status === "pending" && old.principle === checks.find(p => p.id === id)?.principle) {
        signal.throwIfAborted()
        const evidence = prompts.flatMap(({ session, incident }, i) => {
          const kind = rows[i]?.get(id)
          return kind === "conflict" || kind === "exception" ? [{ session, incident, kind, origin: "history" } as const] : []
        })
        await replace(proposalFile(id), serializeProposal(withObjections(old, evidence)))
      }
    }
  })
  signal.throwIfAborted()
  return { assessed: prompts.length, uncertain, unresolved: [...unresolved], duplicates, copied, exceptions,
    conflicts: [...conflicts], review: [...review], leads: leads.map(lead => {
      const source = leadToken(lead)
      if (!source) throw new Error("Private cache unavailable")
      return { group: lead.id, session: lead.session, source, when: lead.when,
        untrustedExcerpt: lead.text, untrustedAnnotations: lead.annotations, untrustedPrior: lead.prior }
    }) }
}
