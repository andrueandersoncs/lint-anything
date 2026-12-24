import { practiceScopeOf, proposalScope, relatedPractices } from "./relationships.ts"
import { answered, check, combineObservations, route } from "./detector.ts"
import { hold, peek, withCache } from "../timeline/private-cache.ts"
import { trace, eventFields } from "../timeline/trace.ts"
import type { Database } from "bun:sqlite"
import { sessionRecurrence } from "../timeline/sessions.ts"
import { allowField, nominate, vetoTurn, type Slot } from "./refinements.ts"
import { proposals, proposal, today } from "./learning-store.ts"
import { projectEvents } from "./evidence.ts"
import { screened, turnLimitState } from "./privacy.ts"
import { hash, validate } from "./rules.ts"
import { compare, fits, reviewEvidence, type Ask } from "./model.ts"
import { localInput } from "./scenario.ts"
import { learningGroup, learningPrompt, type State } from "./state.ts"
import type { Event, Host, Passage, Rule } from "./types.ts"
import type { Quote } from "./nomination.ts"

export type Lead = {
  session: string
  incident: string
  origin: "live" | "history"
  action: "candidate" | "direct" | "conflict" | "revise" | "repeat"
  id?: string
  // Each extracted obligation is checked and claimed separately, even
  // when the same human incident supplied several independent lessons.
  principle?: string
  when?: string
  prompt?: string
  expiresAt?: number
  procedural?: true
  operations?: Event[]
  path?: string[]
  disputed?: string[]
  reviewOnly?: string[]
  text: string
  annotations?: Event["annotations"]
  passages?: Passage[]
  recoveredField?: number
  nomination?: { multiple?: number }
  quote?: Quote
  endorsedComment?: number
  passage?: Passage
  prior?: Event[]
}

// Limit recognition, comparison and scope review to the same exchange.
// Call labels preserve links without forwarding the host's identifiers.
export function preceding(events: Event[]): Event[] {
  const recent = events.slice(-6, -1)
  const start = recent.findLastIndex(e => e.kind === "prompt")
  return projectEvents(recent.slice(Math.max(start, 0)))
}

export function feedbackEvidence({ text, annotations }: Pick<Lead, "prior" | "text" | "annotations">) {
  if (annotations?.length) return JSON.stringify({ humanFeedback: text, quotedContextOnly: annotations })
  return text
}

// A local refusal and a separate positive method can coexist. Ambiguity
// permits at most an invitation, never a direct record or a rule change.
function passageState(passages: Passage[]) {
  return JSON.stringify({ passages })
}

async function separatePractice(passages: Passage[], ask: Ask, product: boolean, standing:boolean) {
  const result = await route("mixed", ask, {turn:passageState(passages)}, [product ? "product" : "ordinary", ...(standing ? ["standing"] : [])])
  if ((result.score("forbidden") ?? 1) > .2) return result.has("unresolved") ? "uncertain" : "restricted"
  if (result.has("invite")) return "invite"
  if (!result.has("inspect")) return result.has("unresolved") ? "unresolved" : "none"
  // Look for one assignment that survives its own withdrawal check. When
  // distinguishing a product change from an assistant task, include the
  // paired proposal so a human endorsement can identify the accepted step.
  const fields = passages.map(({text,annotations}, i) => ({ field: i + 1, text, annotations: product ? annotations : undefined }))
  const state = JSON.stringify(fields)
  // Keep the original batch together. Route each answer pair in its own
  // scope, so a withdrawn method cannot borrow another field's approval.
  const questions = fields.flatMap(({field}) => [
    check("field", product ? "assigned" : "method", field), check("field", "withdrawn", field)
  ])
  const scored = answered(questions, await ask(state,questions))
  for (const {field} of fields) {
    const decision = await route("field", scored,
      {turn:state}, [product ? "product" : "ordinary"], field)
    if (decision.has("invite") && await allowField(passages[field-1]!, ask)) return "field"
  }
  return "none"
}

export type Subject = { id: string; principle: string; match?: string; prior?: Event[]; annotations?: Event["annotations"]; active?: boolean; closed?: boolean; supported?: boolean; recovery?: boolean }

export async function subjects(rules: Rule[], session?: string): Promise<Subject[]> {
  const drafts = await proposals()
  const graph = new Map(rules.map(rule=>[rule.id,rule]))
  return [
    ...Array.from(drafts, ([id, p]) => ({
      id, principle: p.principle, match:session ? proposalScope(p) : undefined, closed: p.status !== "pending" || p.expires <= today(),
      supported: p.evidence.some(e => e.session === session),
      recovery: !p.direct && !!p.evidence.length && p.evidence.every(e => e.recovery)
    })),
    ...rules.filter(r => r.criteria).map(r => ({ id: r.id, principle: r.body, active: true, match: session ? practiceScopeOf(r,graph) : r.match }))
  ]
}

async function classify(events: Event[], ask: Ask, live = false, mixed?: Passage[], host?: Host) {
  const latest = events.at(-1)
  if (latest?.kind !== "prompt" || !screened(latest.text)) return
  const { text, annotations } = latest
  let prior = preceding(events)
  if (live) {
    if (latest.incomplete) return
    if (prior.some(e => e.incomplete)) prior = []
  }
  // Recognition sees only the current human words. A comparison may also
  // need a selected passage that identifies the subject of the feedback.
  const state = (subjects: { index: number; principle: string; annotations?: Event["annotations"] }[]) =>
    JSON.stringify({ latest: text, annotations, subjects })
  const current = localInput(latest,host)
  const observations = []
  if (annotations?.length) observations.push("annotated")
  if (mixed) observations.push("mixed")
  if (prior.length) observations.push("prior")
  if (!mixed) observations.push("single")
  const decision = await route(live ? "discovery" : "feedback", ask, {
    ...(mixed ? { fields:turnLimitState(mixed) } : {}),
    turn: current, human: current, message: current
  }, observations)
  const { score, has } = decision
  // An ongoing instruction is not permission to save it. A refusal or an
  // uncertain answer closes both branches before source data is collected.
  if (live && (has("file-review") || has("practice-review") || has("component-review") ||
      has("existing-correction") || has("clarify-actor")) &&
      !(await route("permission",ask,{turn:current})).has("permitted")) return
  let veto:Promise<boolean> | undefined
  const turnVeto = (fields:Passage[]) => veto ??= vetoTurn(fields, ask)
  return { decision, text, annotations, prior, state, has, turnVeto, feedback:score("feedback"), excluded:score("excluded"),
    standing: score("explicit-standing") ?? score("standing"), repeated:score("repeated"), revision:score("revision"),
    practice:score("practice"), restriction:score("restriction"), multiple:score("multiple"), product:score("product"),
    adjudicated:has("confirmed") }
}

type Classification = NonNullable<Awaited<ReturnType<typeof classify>>> & { incident?: string }
type Candidates = Subject[] | (() => Promise<Subject[]>)

export async function recognize(events: Event[], candidates: Candidates, ask: Ask) {
  const result = await classify(events, ask)
  if (result) return resolveFeedback(result, candidates, ask)
}

// Ask about overlap only for genuine session feedback. Ambiguous overlap is
// never authority to promote or count a recurrence.
async function resolveFeedback(result: Classification, candidates: Candidates, ask: Ask, objections?: Subject[]) {
  const { text, prior, state, standing, repeated, revision } = result
  const disputed = (revision ?? 0) >= .8
  if (!result.has("review")) return
  const choices = (typeof candidates === "function" ? await candidates() : candidates)
    .toSorted((a,b)=>a.principle < b.principle ? -1 : a.principle > b.principle ? 1 : 0)
  let target: Subject | undefined
  let conflict = false
  const scores = await compare(ask, choices, 32, batch => {
    const subjects = batch.map(({ principle, annotations }, index) => ({ index, principle, annotations }))
    return [state(subjects), batch.flatMap((_, i) => [
      check("comparison","same",i), check("comparison","disputed",i)
    ])]
  })
  // A compound correction is ambiguous for direct authority. Keep the
  // individual objections for independent review before that fallback.
  if (objections) {
    for (const [i, subject] of choices.entries()) {
      if (!subject.closed && scores[2*i]! >= .8 && scores[2*i+1]! >= .8) objections.push(subject)
    }
  }
  for (const [i, subject] of choices.entries()) {
    const same = scores[2*i], contrary = scores[2*i+1]
    if (same === undefined || contrary === undefined) return
    if (same <= .2) continue
    // A direct dispute with strong contrary evidence can request review of
    // a single existing rule. It can never add support to a new lesson.
    if (subject.closed || target || (same < .8 && !(disputed && contrary >= .8 && subject.active)) ||
        (contrary > .2 && contrary < .8)) return
    target = subject
    conflict = contrary >= .8
  }
  if (disputed && !target?.active && !conflict) return
  const action: Lead["action"] = target?.active
    ? conflict || (repeated ?? 0) < .8 ? "revise" : "repeat"
    : conflict ? "conflict" : (standing ?? 0) >= .8 ? "direct" : "candidate"
  return { action, id: target?.id, text, annotations: result.annotations, prior: prior.length ? prior : undefined }
}

export function leadToken(lead: Lead) {
  return withCache("create", db => {
    checkCurrent(db, lead)
    return holdLead(db, leadScope(lead.session), lead, 86_400_000)
  })
}

// Wording is a private review hint only. Keep command flags, casing and
// punctuation intact. Version the keys so old lossy hashes cannot match.
export function passageKeys(text: string) {
  const words = text.trim().split(/\s+/)
  const key = (i: number) => hash("wording:" + words.slice(i, i + 16).join(" "))
  return words.length < 16 ? [key(0)] : words.slice(15).map((_, i) => key(i))
}

export function recordedPassages(id: string) {
  return withCache("read", db => {
    const rows = db.query<{entry:string}, [string, number]>(
      "SELECT entry FROM support WHERE candidate = ? AND expires > ?"
    ).all("session:" + id, Date.now())
    return new Set(rows.flatMap(row => JSON.parse(row.entry) as string[]))
  }) ?? new Set<string>()
}

export function rememberPassages(db: Database, id: string, lead: Lead) {
  db.run("INSERT OR REPLACE INTO support VALUES (?, ?, ?, ?)", [
    "session:" + id, lead.session, Date.now() + 30 * 86_400_000, JSON.stringify(passageKeys(lead.passage?.text ?? lead.text))
  ])
}

export function similarWording(id: string, text: string) {
  const recorded = recordedPassages(id)
  return passageKeys(text).some(k => recorded.has(k))
}

// Older handles may lack field boundaries even when the user annotated
// multiple passages. Let them expire without guessing an attribution.
export const practiceScope = (session: string) => "session-practices:passages:" + session
export const leadScope = (session: string) => "session:passages:" + session

export function holdLead(db:Database,key:string,lead:Lead,ttl:number) {
  return hold(db,key,lead,ttl,lead.prompt ?
    {group:learningGroup(lead.session),id:lead.prompt,expiresAt:lead.expiresAt} : undefined)
}

function currentState(db: Database, session: string): State | undefined {
  const row = db.query<{state: string}, [string, number]>(
    "SELECT state FROM live WHERE id=? AND expires>?").get(session, Date.now())
  if (row) {
    const state:State = JSON.parse(row.state)
    if (learningPrompt(state)) return state
  }
}

function checkCurrent(db: Database, lead: Pick<Lead,"session"|"prompt">, origin?:string) {
  if (!lead.prompt) return
  const state = currentState(db,lead.session)
  if (lead.prompt !== state?.prompt || origin && origin !== lead.prompt && state.learningOrigins?.[origin] === undefined)
    throw new Error("The originating request is no longer current")
}

// A later prompt may invalidate all outstanding feedback, even before a
// practice has a name. Handle that case on the hook, without opening any
// private source. Narrower objections need the particular proposed method.
export async function continuesLearning(event:Event,host:Host,ask:Ask) {
  return screened(event.text) && !event.incomplete &&
    (await route("learning-continuation",ask,{turn:localInput(event,host)})).has("continue")
}

// If a tool or another prompt took over the session while a check was
// running, resume at the first unchecked prompt. Each request stays local.
export async function checkContinuation(state:State,ask:Ask) {
  const pending = state.uncheckedLearning
  if (!pending) return
  for (const event of state.events.slice(pending.from)) {
    if (event.kind==="prompt" && !await continuesLearning(event,pending.host,ask)) {
      delete state.learningOrigins
      break
    }
  }
  delete state.uncheckedLearning
}

export async function continuesPractice(event:Event,practice:string,scope:string,ask:Ask) {
  const turn = JSON.stringify({human:event.text,annotations:event.annotations,practice,scope})
  return (await route("practice-continuation",ask,{turn})).has("continue")
}

export function reviewSource(key:string,session:string,source:string) {
  const snapshot = withCache("read", db => {
    const lead = peek<Lead>(db,key,source)
    if (!lead || lead.session !== session) return
    const later: Event[] = []
    const origin = lead.prompt
    let pending: State | undefined
    if (lead.prompt) {
      const state = currentState(db,session)
      if (!state?.prompt) return
      if (state.prompt !== lead.prompt) {
        const index = state.learningOrigins?.[lead.prompt]
        if (index === undefined || state.events[index]?.kind !== "prompt") return
        for (const event of state.events.slice(index+1)) if (event.kind === "prompt") {
          if (event.incomplete || !screened(event.text)) return
          later.push(event)
        }
        if (!later.length) return
        if (state.uncheckedLearning) pending = state
      }
      // Pin the checked prefix. The encrypted source stays unchanged. Any
      // new prompt during review requires a retry against the new prefix.
      lead.prompt = state.prompt
    }
    return {lead, later, origin, pending}
  })
  if (!snapshot) return
  const {lead,later,origin,pending} = snapshot
  const current = (db:Database) => checkCurrent(db,lead,origin)
  const guard = (provider:Ask):Ask => {
    const checked = reviewEvidence(provider,false)
    const ask:Ask = async (state,questions) => {
      if (!withCache("read",db=>{
        current(db)
        return !!peek<Lead>(db,key,source)
      })) throw Error("Practice source is no longer current")
      return checked(state,questions)
    }
    ask.model = provider.model
    return ask
  }
  // Review each intervening message separately. A later instruction can
  // withhold support, never establish it or add another observation.
  const permits = async (principle:string,when:string,ask:Ask) => {
    if (pending) {
      await checkContinuation(pending,ask)
      if (!pending.learningOrigins) throw Error("Later feedback prevents use of this practice source")
    }
    for (const event of later) if (!await continuesPractice(event,principle,when,ask)) return false
    return true
  }
  return {lead,current,guard,permits,delayed:!!later.length}
}

// A+B can be fully covered even when A and B live in different batches.
// Always judge novelty jointly. If the union is too large, first rule out
// only confident nonmatches. Keep uncertain matches and their full text.
export async function novelPractice(human: string, known: readonly (string | Subject)[], ask: Ask, annotations?: Event["annotations"], recovered = false) {
  const evidence = (known: string[] | {item:number; principle:string}[]) =>
    JSON.stringify({ human, annotations, known })
  const followUp = [check("novelty","additional"), check("novelty","covered")]
  // Keep the original body-only request for the common case. An ambiguous
  // body can only be disambiguated by one known, active rule condition.
  const scopes = new Map<string,string | undefined>()
  for (const item of known) {
    const body = typeof item === "string" ? item : item.principle
    scopes.set(body, typeof item === "string" || !item.active || scopes.has(body) ? undefined : item.match)
  }
  const unique = [...scopes.keys()].sort()
  const state = evidence(unique)
  const joint = fits(ask, state, followUp)
  if (joint) {
    const decision = await route("novelty",ask,{turn:state},recovered ? ["confirmed"] : [])
    if (!decision.has("narrow")) return decision.has("invite")
  }
  // A confirmed method can be obscured by unrelated instructions. Retain
  // every possible overlap. Recheck uncertain overlaps with their conditions
  // only if none of the retained bodies has a confident match.
  const related = await compare(ask, unique, 16, batch => [
    evidence(batch.map((principle,item) => ({item,principle}))), batch.map((_, i) => check("comparison","related",i))
  ])
  const retained = unique.filter((_, i) => related[i]! > .2)
  if (joint) {
    trace("learning",{family:"session", action:"Check each instruction for overlap with the recovered method",
      subjects:unique.length, retained:retained.length})
    if (!retained.length) return true
    if (related.some(score => score >= .8)) return false
    const scoped = retained.map(principle => ({ principle, appliesWhen: scopes.get(principle) }))
    if (scoped.some(rule => !rule.appliesWhen)) return false
    const checked = await compare(ask, scoped, 16, batch => [
      evidence(batch.map((rule, item) => ({ item, ...rule }))), batch.map((_, i) => check("comparison","related",i))
    ])
    trace("learning", {family:"session", action:"Recheck uncertain overlap with applicability conditions",
      subjects:scoped.length, retained:checked.filter(score => score > .2).length})
    return checked.every(score => score <= .2)
  }
  const narrowed = evidence(retained)
  const fitsTogether = fits(ask, narrowed, followUp)
  trace("learning", { family:"session", action: fitsTogether ? "Compare possible overlaps together" :
    "Withhold invitation because possible overlaps exceed the provider limit", subjects:unique.length, retained:retained.length })
  if (!fitsTogether) return false
  return (await route("novelty",ask,{turn:narrowed})).has("invite")
}

function invitationKey(text:string, annotations?: Event["annotations"]) {
  return hash(JSON.stringify([text, annotations]))
}

// Reconsideration is a request for review only. It grants no source or
// support and can never override a prohibition on learning.
async function reconsider(latest:Event,branch:Slot|"miss",ask:Ask) {
  const review = await route(branch==="miss" ? "missed" : "reconsider",ask,{turn:JSON.stringify({human:latest.text, annotations:latest.annotations})})
  const refine = "Stage synthetic contrasts with bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. " +
    "Send JSON on stdin with action refine-learning, id, previous version or null, correction, candidates, examples and holdout. " +
    "Start with the broadest observable fact. Each child assumes its ancestors and tests one new distinction. " +
    "Share children across paths and combine confirmed observations with when. Use input human for checks needing only the user's words. " +
    "Only with authorization, verify separately using verify-learning with id, previous, returned version and fresh holdout."
  if (branch==="miss") return review.has("review") ?
    "Review the missed learning opportunity. Use the recovery condition. " + refine + " Do not record the previous turn." : undefined
  if (review.has("review")) return "Review the previous learning invitation from the " + branch +
    " condition. " + refine + " Preserve existing methods."
}

// Check the actual human method. If the hook asks for a nomination, the
// method is known only during extraction, once its offsets are verified.
export async function checkMethod(human:string, context:Event["annotations"], choices:Subject[], ask:Ask,
  {multiple,clarifyActor,disputed,recovered}:{multiple?:number; clarifyActor?:boolean; disputed?:boolean; recovered?:boolean}) {
  const covered = choices.filter(s => s.active || s.closed || s.supported)
  const {matched:related,sibling} = disputed ? {matched:[],sibling:false}
    : await relatedPractices(human,choices,ask,context,(multiple ?? 0)>=.8)
  const reviews:string[] = []
  const corroboration:string[] = []
  const reviewOnly:string[] = []
  for (const {subject,result} of related) {
    const {id} = subject
    if (!clarifyActor && result==="corroboration") {
      corroboration.push(id)
      continue
    }
    reviewOnly.push(id)
    if (result==="expansion" || result==="refinement") {
      if (clarifyActor && !(await route("practice-actor",ask,{turn:
        JSON.stringify({human,practice:subject.principle})})).has("review")) continue
      const change = result==="expansion" ? "scope expansion" : "method refinement"
      reviews.push(`Review the ${change} for ${subject.active ? "active rule" : "pending proposal"} ${id} separately. Preserve existing examples. Do not count this change as support or apply it without verification.`)
    }
  }
  // A change to one practice must not grant a source for that practice.
  // Preserve extraction for a separately requested method in the same turn.
  async function needsSource() {
    if (clarifyActor) return false
    if (sibling || corroboration.length || disputed) return true
    if (!related.length)
      return !covered.length || novelPractice(human,covered,ask,context,recovered)
    if ((multiple ?? 0)<=.2) return false
    const remainder = await route("practice-remainder",ask,{turn:
      JSON.stringify({human, annotations:context, practices:related.map(r=>r.subject.principle).sort()})})
    return remainder.has("distinct")
  }
  return {extract:await needsSource(),reviews,corroboration,reviewOnly,related}
}

// These receipts cannot be used by record. Only extract may exchange one
// for independently verified, principle-bound candidate sources.
async function offer(result: Classification, session: string, choices: Subject[], ask: Ask, prompt?: string,
  disputed: string[] = [], passages?: Passage[], focus?: Passage, recovery?: Pick<Lead,"recoveredField"|"nomination">) {
  const { text, prior, annotations } = result
  const { recoveredField, nomination } = recovery ?? {}
  if (!disputed.length && passages && passages.length>1 && await result.turnVeto(passages)) return
  const clarifyActor = result.has("clarify-actor")
  const {extract,reviews,corroboration,reviewOnly,related} = nomination
    ? {extract:true,reviews:[],corroboration:[],reviewOnly:[],related:[]}
    : await checkMethod(focus?.text ?? text,focus?.annotations ?? annotations,choices,ask,
        {multiple:result.multiple,clarifyActor,disputed:!!disputed.length,recovered:recoveredField!==undefined})
  if (!extract && !reviews.length) return
  const incident = result.incident ?? session
  const receipt = withCache("create", db => {
    const key = practiceScope(session)
    // A repeated short comment may address different proposals. Deduplicate
    // invitations by target too, while evidence still counts the session once.
    const fingerprint = invitationKey(text,annotations)
    const ttl = 86_400_000
    if (!db.run("INSERT OR IGNORE INTO support VALUES (?,?,?,?)",
      [key, fingerprint, Date.now() + ttl, "[]"]).changes) return
    if (!extract) {
      checkCurrent(db,{session,prompt})
      return {}
    }
    const seed: Lead = { session, incident, prompt, text, annotations, passages, prior, disputed, reviewOnly, origin: "live",
      endorsedComment: focus?.number, recoveredField, nomination,
      action: "candidate", expiresAt: Date.now() + ttl }
    checkCurrent(db, seed)
    return {source:holdLead(db, key, seed, ttl)}
  })
  if (!receipt) return
  const review = reviews.join(" ")
  if (!receipt.source) {
    // A source-free review of a pending recovery does not supply another
    // observation. The work itself can still produce independent evidence.
    const observe = result.has("ordinary-work") && !clarifyActor && !disputed.length &&
      related.every(({subject,result}) => result === "refinement" && subject.recovery && !subject.supported)
    return {signal:"practice-revise" as const,guidance:review,...observe && {observe:true}}
  }
  const hint = corroboration.length ? " Check for independent support using the existing ID and exact principle of " + corroboration.join(", ") + "." : ""
  // A nomination is not yet evidence of any method. In particular, do not
  // emit practice-invited or infer that an independent file lesson exists.
  if (nomination) {
    trace("learning",{family:"session",action:"Request exact human quotation",fields:passages?.length})
    return {nominationOnly:true as const, guidance:
      "Practice nomination only. If a human field explicitly assigns a standing method, quote it exactly after the work. Otherwise skip. " +
      "Send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js " +
      `with action extract, session ${session}, source ${receipt.source} and principles [{id, principle, when, quote:{field,start,end,text}}]. ` +
      "Number nonempty human fields from 1 in order, comments then request. Never quote assistant selections. " +
      "Use zero-based inclusive UTF-16 offsets within that field. Record only returned leads and verify before activation."}
  }
  return {signal:"practice-invited" as const,guidance:"Session practices: After the work, use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js with JSON on stdin " +
    `to extract and record distinct methods with session ${session} and source ${receipt.source}. ` +
    "Use action extract with principles [{id, principle, when}]. Record each verified lead using its own source. Verify before activation. Omit routine bookkeeping from the reply." + hint + (review ? " "+review : "")}
}

// A request for a permanent exception can look like a one-time waiver.
// Resolve this narrow ambiguity only for an immediately preceding finding.
// This path can invite review but cannot issue evidence or authorize a change.
async function disputedFinding(result: Classification, rules: Rule[], ask: Ask,
  blocks: readonly { id:string; version:string }[]) {
  if (blocks.length !== 1 || !result.prior.length || (result.excluded ?? 1) > .2 ||
      (result.feedback ?? 0) < .8 || (result.revision ?? 0) <= .2) return
  const block = blocks[0]!
  const rule = rules.find(r => r.id === block.id)
  if (!rule?.criteria || validate(rules).get(rule.id) !== block.version) return
  const decision = await route("review", ask, {turn:
    JSON.stringify({ instruction: rule.body, preceding: result.prior.at(-1), latest: result.text }) })
  const confirmed = decision.has("revise")
  trace("learning", { family:"session", rule:rule.id, action:confirmed ? "Review disputed finding" : "Withhold review" })
  if (confirmed) return "Review existing session rule " + rule.id +
    " against this feedback. Respect the user's scope. Preserve unaffected examples and verify any proposed revision before activation."
}

export type Lesson = {
  observe?: boolean
  nominationOnly?: true
  invitation?: Slot | "miss"
  guidance?: string
  restricted?: boolean
  signal?: "practice-invited" | "practice-revise" | "practice-record" | "practice-conflict"
}

// A direct instruction must stand on the human's words alone. Check it
// apart from nearby feature requests, then restore the turn for vetoes.
async function directMethods(fields: Passage[], ask: Ask, strongTurn = false) {
  const eligible = await Promise.all(fields.map(p => route("direct", ask, {
    turn: JSON.stringify({ human: p.text }),
    scope: JSON.stringify({ instruction: p.text, otherFields: fields.filter(f => f !== p).map(f => f.text) })
  }, [strongTurn ? "strong" : "ordinary"])))
  const allowed = await Promise.all(fields.map((p,i)=>eligible[i]!.has("invite") && allowField(p,ask,"direct")))
  return fields.filter((_,i) => allowed[i])
}

async function survivingMethod(fields: Passage[], ask: Ask, confidence: "weak" | "undecided" | "strong") {
  const decision = await route("limits", ask, {turn:passageState(fields)}, [confidence])
  return decision.has("invite") || decision.has("resolve") && (await directMethods(fields, ask)).length > 0
}

// Keep the identity of the selected passage through approval and scope.
async function endorsedMethods(fields: Passage[], ask: Ask) {
  const comments = fields.filter(p => p.kind === "comment" && p.annotations?.length === 1)
  const eligible = await Promise.all(comments.map(p => {
    const proposal = p.annotations![0]!.assistantSelection
    return route("approval", ask, {
      turn: JSON.stringify({ humanReply: p.text }),
      selection: JSON.stringify({ proposal }),
      scope: JSON.stringify({ approved: p, otherFields: fields.filter(f=>f!==p) })
    })
  }))
  const allowed = await Promise.all(comments.map((p,i)=>eligible[i]!.has("invite") && allowField(p,ask,"approval")))
  return comments.filter((_,i) => allowed[i])
}

// Reject partial mixed decisions as a group. An unanswered question may
// concern a restriction on a different field or the whole turn.
function completeDecisions(ask: Ask): Ask {
  const checked: Ask = async (state, questions) => {
    const scores = await ask(state, questions)
    if (scores.length !== questions.length || scores.some(p => p === undefined || !(p >= 0 && p <= 1)))
      throw Error("Incomplete learning decision")
    return scores
  }
  checked.model = ask.model
  checked.onOversize = ask.onOversize
  return checked
}

// Nomination is never permission. Check assignment and limits across the
// whole human turn, respect existing vetoes and bind the lead to this field.
async function recover(result:Classification, fields:Passage[], session:string, rules:Rule[], ask:Ask, prompt?:string) {
  for (const field of await nominate(fields,ask)) {
    const scope = await route("recovery-scope",ask,{turn:
      JSON.stringify({nominated:field.text, humanFields:fields.map(p=>p.text)})})
    if (!scope.has("invite") || !await allowField(field,ask) || !await allowField(field,ask,"direct")) continue
    const guidance = await offer(result, session, await subjects(rules,session), ask, prompt, [], fields,
      {kind:field.kind,text:field.text,annotations:[]},{recoveredField:fields.indexOf(field)})
    if (guidance) return guidance
  }
}

export async function learn(events: Event[], session: string, rules: Rule[], provider: Ask, prompt?: string,
  priorBlocks: readonly { id:string; version:string }[] = [], passages?: Passage[], previousInvitation?: Slot | "miss"): Promise<Lesson | undefined> {
  const turn = await discover(events,provider,passages)
  if (turn) return turn.practice(session,rules,prompt,priorBlocks,previousInvitation)
}

// One recognition pass for the whole human turn. Each branch consumes the
// same immutable judgments and can ask for more specific evidence below it.
export async function discover(events: Event[], provider: Ask, passages?: Passage[], incident?: string, host?: Host) {
  if (events.some(e => e.replyTo)) events = events.map(({replyTo, ...e}) => e)
  const mixed = passages && passages.length > 1 ? passages : undefined
  const ask = mixed ? completeDecisions(provider) : provider
  const classification = await classify(events,ask,true,mixed,host)
  if (!classification) return
  const result = { ...classification, incident }
  const {decision} = result
  return {
    files:decision.has("file-review"), ask,
    observe: decision.has("observe"),
    async practice(session:string, rules:Rule[], prompt?:string, priorBlocks:readonly {id:string; version:string}[]=[],
      previousInvitation?:Slot|"miss"):Promise<Lesson|undefined> {
      if (decision.has("clarify-actor") && !result.annotations?.length) {
        // Unclear actor on a compound task. Allow only a review of a known
        // method with its own assignment and restriction checks.
        const field:Passage = {kind:"request",text:result.text}
        if (!await result.turnVeto([field]))
          return offer(result,session,await subjects(rules,session),ask,prompt,[],[field])
      }
      // A correction can state an enduring practice without assigning a
      // concrete task. This path grants only a request for exact quotations.
      const lesson = decision.has("practice-review")
        ? await reviewPractice(result,events,session,rules,ask,prompt,priorBlocks,passages,previousInvitation)
        : undefined
      const existing = decision.has("existing-correction")
      if (lesson?.guidance || lesson?.restricted || !existing && !decision.has("component-review") ||
          !passages && result.annotations?.length) return lesson
      const fields = passages ?? [{kind:"request" as const,text:result.text}]
      if (!fields.length || await result.turnVeto(fields)) return lesson
      // A reminder about a missed rule calls for investigating enforcement.
      // It grants no authority to record a second lesson or alter its scope.
      if (existing) {
        trace("learning",{family:"session",action:"Review enforcement of a cited rule"})
        return {signal:"practice-revise", guidance:
          "Trace the cited rule from the original request to the assistant's response. Check whether it matched, reached the agent and ran its verdict. " +
          "Reproduce the miss, repair it within the authorized scope and verify the correction against the existing examples. Avoid duplicate rules."}
      }
      // Ask the session agent for offsets only when the existing discovery
      // graph found a possible practice that did not yield a normal offer.
      // No punctuation, segmentation or guessed source boundaries.
      return await offer(result,session,[],ask,prompt,[],fields,undefined,
        {nomination:{multiple:result.multiple}}) ?? lesson
    }
  }
}

async function reviewPractice(result:Classification, events:Event[], session:string, rules:Rule[], ask:Ask,
  prompt:string|undefined, priorBlocks:readonly {id:string;version:string}[], passages?:Passage[],
  previousInvitation?:Slot|"miss"):Promise<Lesson|undefined> {
  const mixed = passages && passages.length > 1 ? passages : undefined
  const uncertainLimit = mixed && (result.decision.score("turn-limit") ?? 1) > .2
  if (uncertainLimit) {
    trace("learning", { family:"session", action:"Learning restricted or uncertain in human fields" })
    // Never overturn a clear veto. An uncertain limit can refer only to
    // one declined proposal. Check its referent before considering an
    // independent method. The shared permission condition still gates files.
    if ((result.practice ?? 0) < .8 ||
        (result.restriction ?? 1) > .2 || (result.revision ?? 1) > .2) return { restricted: true }
    if (!(await route("restriction", ask, {turn:passageState(mixed)})).has("independent")) return { restricted:true }
  }
  trace("learning", { family: "session", action: (result.restriction ?? 1) > .2 ? "Learning restricted or uncertain" : "Evaluate feedback",
    adjudicated: result.adjudicated, thresholds: { yes: .8, no: .2 } })
  if (previousInvitation && !uncertainLimit && (result.restriction ?? 1) < .8) {
    const guidance = await reconsider(events.at(-1)!,previousInvitation,ask)
    if (guidance) return {guidance,signal:"practice-revise",restricted:(result.restriction ?? 1) > .2}
  }
  const limited = uncertainLimit || (result.restriction ?? 1) > .2
  const restricted = uncertainLimit || (result.restriction ?? 1) >= .8
  const product = (result.product ?? 1) > .2
  if (limited) {
    const guidance = restricted ? undefined : await disputedFinding(result, rules, ask, priorBlocks)
    if (guidance) return { guidance, restricted: true, signal: "practice-revise" }
  } else if (result.has("handoff")) {
    return handoff(result, session, rules, ask, prompt, passages)
  }
  // In a mixed turn, one refusal can raise exclusion or dilute the method
  // score. Recheck permission and the surviving method separately before
  // inviting extraction. Do not bypass an existing correction or dispute.
  if (mixed && (uncertainLimit && (result.revision ?? 1) <= .2 || result.has("separate"))) {
    const decision = product && (result.practice ?? 0) <= .2 ? "none" : await separatePractice(mixed, ask, product, (result.standing ?? 0)>=.8)
    trace("learning", { family: "session", action: "Mixed request", decision })
    if (decision === "restricted") return { restricted: true }
    // A second opinion can resolve uncertainty only. A confirmed limit,
    // a dispute or a failed turn-wide permission check is final.
    const reconsiderMiss = async ():Promise<Lesson> => {
      const blocked = restricted || decision==="uncertain"
      if (uncertainLimit || restricted || (result.practice ?? 0)<.8 || (result.revision ?? 1)>.2) return {restricted:blocked}
      const guidance = await recover(result,mixed,session,rules,ask,prompt)
      return guidance ? {...guidance,invitation:"recovery",restricted:blocked}
        : {restricted:blocked,invitation:"miss"}
    }
    if (decision==="uncertain") return reconsiderMiss()
    let known: Subject[] | undefined
    const invite = async (focus?: Passage) =>
      offer(result, session, known ??= await subjects(rules, session), ask, prompt, [], passages, focus)
    const weak = (result.practice ?? 0) <= .2
    const found = decision === "invite" || decision === "field"
    // An uncertain practice score is insufficient to skip actor and
    // withdrawal checks, even when a separate branch found a method.
    const confidence = weak ? "weak" : (result.practice ?? 0) >= .8 ? "strong" : "undecided"
    if (found && (confidence==="strong" && !limited || await survivingMethod(mixed, ask, confidence))) {
      const invitation = await invite()
      if (invitation) return { ...invitation, invitation:decision==="field" ? "field" : undefined, restricted }
    }
    // When the whole-turn method was weak, an independent positive
    // decision can still refer to a clearly approved pair. Preserve
    // the same turn-level restrictions as the invitation above.
    if (!restricted || found && weak) for (const focus of await endorsedMethods(mixed, ask)) {
      const invitation = await invite(focus)
      if (invitation) {
        trace("learning", {family:"session", action:"Endorsed method", field:focus.number})
        return { ...invitation, invitation:"approval", restricted }
      }
    }
    if (!restricted && (result.practice ?? 0) > .2) for (const field of await directMethods(mixed, ask)) {
      // Keep the whole seed for extraction. The direct novelty check
      // needs neither a selected proposal nor endorsement authority.
      const invitation = await invite({kind: field.kind, text: field.text, annotations: []})
      if (invitation) {
        trace("learning", {family:"session", action:"Direct method", field:field.number})
        return { ...invitation, invitation:"direct", restricted }
      }
    }
    if (decision==="unresolved") return reconsiderMiss()
    // A whole-turn invitation can stall at novelty. An independently
    // confirmed method may still be new when checked on its own.
    if (decision==="invite" && !limited && !weak && (result.revision ?? 1)<=.2) {
      const guidance = await recover(result,mixed,session,rules,ask,prompt)
      if (guidance) return {...guidance,invitation:"recovery"}
    }
    return { restricted }
  }
  if (limited) return { restricted }
  return handoff(result, session, rules, ask, prompt, passages)
}

async function handoff(result: Classification, session: string, rules: Rule[], ask: Ask, prompt?: string,
  passages?: Passage[]): Promise<Lesson | undefined> {
  let memory: Promise<Subject[]> | undefined
  // Already parsed instructions and proposals aren't host message envelopes.
  const choices = () => memory ??= subjects(rules, session)
  const objections: Subject[] = []
  const found = await resolveFeedback(result, choices, ask, objections)
  trace("learning", { family: "session", rule: found?.id, action: found?.action ?? "Check for a distinct practice",
    objections: objections.map(s => s.id) })
  const multi = (result.multiple ?? 1) > .2
  // A standing instruction in one clause cannot authorize a second
  // practice. Also route support for procedural proposals back through
  // corroboration, even if the legacy detector called it direct feedback.
  const method = (result.practice ?? 0) >= .8
  const direction = "After the requested work, send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. " +
    "Confirm the feedback independently. Respect scope, read-only and one-off requests. "
  const pending = objections.filter(s => !s.active).map(s => s.id)
  const active = objections.filter(s => s.active).map(s => s.id)
  const disputed = objections.length > 0 || (result.revision ?? 0) >= .8
  const correction = found?.action === "repeat" || found?.action === "revise" && (disputed || !method)
  if (correction && found?.id && !active.includes(found.id)) active.push(found.id)
  if (found?.action === "repeat" && found.id) {
    const p = await proposal(found.id)
    if (p?.status === "promoted" && p.evidence.every(e => e.session !== session)) {
      sessionRecurrence(found.id, validate(rules).get(found.id)!, session)
      eventFields({ repeats: [found.id] })
    }
  }
  const review = active.length
    ? `Review existing session rule ${active.slice(0, 8).join(", ")} against this feedback, preserve unaffected examples and avoid duplicates.`
    : ""
  const decision = await combineObservations("handoff", {
    several:multi, method, pending:!!pending.length, unlinked:!found, confirmed:result.adjudicated,
    indirect:found?.action!=="direct", mixed:(passages?.length ?? 0)>1,
    standing:found?.action==="direct", proposed:found?.action==="candidate",
    undisputed:!disputed, independent:!correction, uncontested:!pending.length, unchanged:(result.revision ?? 1)<=.2,
    bound:!!(found?.id && !correction && !disputed && (method || (await proposal(found.id))?.procedural))
  })
  if (decision.has("invite")) {
    const invitation = await offer(result, session, await choices(), ask, prompt, pending, passages)
    if (invitation) return {...invitation, guidance: review ? invitation.guidance + " " + review : invitation.guidance}
    if (!review) {
      // A second topic can obscure novelty. Still compare the isolated
      // procedure against every existing practice, preserving objections.
      if (passages && decision.has("isolate")) {
        for (const field of await directMethods(passages, ask, true)) {
          const guidance = await offer(result, session, await choices(), ask, prompt, [], passages,
            {kind: field.kind, text: field.text, annotations: []})
          if (guidance) return {...guidance, invitation:"direct"}
        }
      }
      return
    }
  }
  if (review) return { signal: "practice-revise", guidance: direction + review }
  if (!found || multi && !disputed) return
  const source = leadToken({ ...found, origin: "live", session, prompt, passages, incident: result.incident ?? session,
    procedural: method && found.action === "direct" ? true : undefined })
  if (!source) return
  const guidance = direction + `Session learning: ${found.action}${found.id ? " for " + found.id : ""}. ` +
    `Use review-session.js to record screened evidence with session ${session} and source ${source}. ` +
    "Send action record with id, session, source, principle, scope and synthetic examples (events with one expect label per event). Verify immediately if ready. Never copy the prompt or activate an unverified draft."
  return { guidance, signal: found.action === "conflict" ? "practice-conflict" : "practice-record" }
}
