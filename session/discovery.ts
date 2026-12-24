import { check, route } from "./detector.ts"
import { recognize, type Subject } from "./learning.ts"
import { compare, type Ask } from "./model.ts"
import { reviewQuotation, type Quote } from "./nomination.ts"
import { screened, usableContext } from "./privacy.ts"
import type { Event, Passage } from "./types.ts"

export type Principle = { id: string; principle: string }
export type Relation = "support" | "exception" | "conflict" | "uncertain" | "unrelated"

// These explicit limits cannot become supporting examples even when a
// different part of the same message asks for a particular workflow.
function input(events: Event[]) {
  const latest = events.at(-1)
  if (latest?.kind !== "prompt" || !screened(latest.text) || latest.incomplete ||
      events.length > 6 || !events.slice(0, -1).every(usableContext)) return
  return { human: latest.text, annotations: latest.annotations }
}

const humanEvidence = (entry: { human: string; annotations?: Event["annotations"] }) =>
  JSON.stringify({human:entry.human})

const restricted = check("history","restricted")

// A discovery hit is permission to *consider* a screened field within this
// import. It confers neither standing authority nor an independent vote.
export async function discover(events: Event[], ask: Ask): Promise<boolean> {
  const entry = input(events)
  if (!entry) return false
  const state = humanEvidence(entry)
  const feedback = await recognize(events, [], ask)
  const decision = await route("history",ask,{turn:state},[feedback ? "recognized" : "undecided"])
  return decision.has("discover") && (await route("permission",ask,{turn:state})).has("permitted")
}

// A field that did not seed a lesson can still waive or contradict it.
// Put each proposed practice in the evidence, never in the instructions.
// Resolve an ambiguous score only from a self-contained human instruction.
// A selected assistant passage cannot supply either the actor or the method.
async function directSupport(field: Passage, principle: string, ask: Ask, situation?: string) {
  return (await route("paraphrase",ask,{turn:
    JSON.stringify({ proposedPractice: principle, situation, humanRequest: field.text })
  })).has("supported")
}

// Separate comparisons also keep other hypotheses from affecting the score.
export async function assessPrinciples(events: Event[], principles: readonly Principle[], ask: Ask,
  reviewAmbiguity?: (id: string, state: string) => Promise<void>,
  source?: { passage: Passage; confirmed: Set<string> } | { fields: Passage[]; confirmed: Map<string, Passage> }) {
  const results = new Map<string, Relation>()
  const entry = input(events)
  if (!entry) return results
  if (new Set(principles.map(p => p.id)).size !== principles.length ||
      principles.some(p => !screened(p.principle, 500))) throw new Error("Invalid or duplicate principle")
  for (const { id, principle } of principles) {
    const state = JSON.stringify({ ...entry, proposedPractice: principle })
    const decision = await route("support", ask, {turn:state})
    const support = decision.score("support")!, exception = decision.score("exception")!, conflict = decision.score("conflict")!
    if (conflict < .8 && exception < .8 && (conflict > .2 || exception > .2))
      await reviewAmbiguity?.(id, state)
    // A short endorsement can be diluted by other subjects. Recheck the
    // proposed principle against the actual pair only for unclear support.
    // Never override a negative, objection or uncertain exception.
    let confirmed = decision.has("supported")
    const ambiguous = decision.has("recheck")
    if (ambiguous && source && "passage" in source) {
      const focus = source.passage
      confirmed = (await route("accepted",ask,{turn:
        JSON.stringify({ focus, principle })
      })).has("supported")
      if (confirmed) source.confirmed.add(id)
    }
    if (ambiguous && source && "fields" in source) {
      const matches = await Promise.all(source.fields.map(p => directSupport(p, principle, ask)))
      if (matches.filter(Boolean).length === 1) {
        source.confirmed.set(id, source.fields[matches.indexOf(true)]!)
        confirmed = true
      }
    }
    results.set(id, conflict >= .8 ? "conflict" : exception >= .8 ? "exception" :
      conflict > .2 || exception > .2 ? "uncertain" : confirmed ? "support" :
      support <= .2 ? "unrelated" : "uncertain")
  }
  const isolated = source && "fields" in source && source.fields.length > 1 && entry.annotations?.length
  if ([...results.values()].includes("support") || isolated) {
    const state = humanEvidence(entry)
    if (((await ask(state, [restricted]))[0] ?? 1) > .2)
      for (const [id, relation] of results) if (relation === "support" || isolated && relation === "unrelated") results.set(id, "uncertain")
  }
  return results
}

// Reuse existing IDs. Do not evade a dismissed or conflicted proposal by
// giving the same conduct another name. A related topic alone is insufficient.
export async function overlaps(proposed: string, existing: Subject[], ask: Ask, when?: string) {
  const ordered = existing.toSorted((a,b)=>a.principle < b.principle ? -1 : a.principle > b.principle ? 1 : 0)
  const scores = await compare(ask, ordered, 16, batch => [
    JSON.stringify({ proposed, existing: batch.map(({principle}, item) => ({item, principle})) }),
    batch.map((_, i) => check("file-evidence","overlap",i))
  ])
  const related:string[] = []
  for (const [i,subject] of ordered.entries()) {
    const score = scores[i]!
    if (score <= .2) continue
    // Resolve only uncertain comparisons with active, scoped instructions.
    // Never override a positive duplicate, conflict or pending proposal.
    if (score < .8 && when && subject.active && subject.match) {
      const pair = [{when:subject.match, practice:subject.principle}, {when, practice:proposed}]
      const decision = await route("distinct-practices",ask,{turn:
        JSON.stringify(pair)})
      if (decision.has("distinct")) continue
    }
    related.push(subject.id)
  }
  return related
}

export async function taskScope(human: string | undefined, when: string, ask: Ask, annotations?: Event["annotations"]) {
  const [score] = await ask(JSON.stringify({ human, annotations, situation: when }), [check("file-evidence","scope")])
  return score
}

// Called only after checking the whole exchange for support and objections.
// Never assemble a vote from a method in one field and a task in another.
export async function supportingPassage(
  prompt: { text: string; annotations?: Event["annotations"]; prior?: Event[]; passages?: Passage[] },
  item: { principle: string; when?: string; quote?: Quote }, ask: Ask,
  objection?: (kind: "exception" | "conflict") => void,
  resolveDirect = false
): Promise<Passage | undefined> {
  // A pre-upgrade annotated receipt has lost its original boundaries.
  if (!prompt.passages && prompt.annotations?.length) return
  const fields = prompt.passages ?? [{ kind: "request" as const, text: prompt.text }]
  const nominated = item.quote && await reviewQuotation(fields,item.quote,ask)
  if (item.quote) {
    // The quote must establish this particular method and situation on
    // its own. Keep the enclosing field intact for attribution and vetoes.
    const words: Passage = {kind:"request",text:item.quote.text}
    if (!nominated || !item.when) return
    // A standing instruction can describe future work without assigning
    // that work now. The quoted words must establish that scope themselves.
    const scope = await route("quoted-scope",ask,{turn:JSON.stringify({human:words.text,situation:item.when})})
    if (!scope.has("applies") ||
        !await directSupport(words,item.principle,ask,item.when)) return
  }
  let match: Passage | undefined
  let veto: "exception" | "conflict" | undefined
  let ambiguous = false
  for (const field of fields) {
    const { text, annotations } = field
    const direct = resolveDirect ? { fields: [field], confirmed: new Map<string, Passage>() } : undefined
    if (fields.length > 1 || text !== prompt.text) {
      const events: Event[] = [...prompt.prior ?? [], { kind: "prompt", text, annotations }]
      const relations = await assessPrinciples(events, [{ id: "source", principle: item.principle }], ask, undefined, direct)
      const relation = relations.get("source")
      if (relation === "conflict" || relation === "exception" && !veto) veto = relation
      if (relation !== "support") continue
    }
    if (item.when) {
      const scope = await taskScope(text, item.when, ask, annotations)
      if (scope === undefined || scope <= .2) continue
      // Only the verified range in this very field can resolve uncertainty.
      if (scope < .8 && nominated !== field) continue
      if (direct?.confirmed.has("source")) {
        // The selected text did not establish support. Verify assignment
        // in the same human-only context that supplied the procedure.
        if (!await directSupport(field, item.principle, ask, item.when)) continue
      } else if (prompt.passages) {
        const assigned = (await route("assignment",ask,{turn:
            JSON.stringify({ human: text, annotations, proposedPractice: item.principle, situation: item.when })})).score("activity")
        if ((assigned ?? 0) < .8 && (!resolveDirect || (assigned ?? 0) <= .2 ||
            !await directSupport(field, item.principle, ask, item.when))) continue
      }
    }
    if (match) ambiguous = true
    match = field
  }
  if (veto) objection?.(veto)
  if (!ambiguous && !veto && (!nominated || nominated === match)) return match
}
