import type { Question } from "../src/decision-model.ts"
import type { Match } from "./engine.ts"
import { no } from "./enforcement.ts"
import { foregroundComplete } from "./operations.ts"
import type { Ask } from "./model.ts"
import { localInput, scenarioQuestion } from "./scenario.ts"
export { localInput } from "./scenario.ts"
import { hash, projectRoot, validate } from "./rules.ts"
import { turnStart, type Event, type Host, type Rule } from "./types.ts"

// Positions refer to the retained, ordered prefix. A shared fact survives
// invalidation as long as one of its original witnesses survives.
type Fact = { at: number; via: string[]; version?: string; answered?: boolean; ambiguous?: boolean }
type Snapshot = {
  key: string
  facts: [string, Fact][]
  obligations?: [string, Fact][]
  uncertain?: string[]
  clarifying?: boolean
  guards?: [string,number|null][]
  start?: number
  graph?: string
}
export type Checkpoint = Snapshot & { rewind?: { index:number; before:Snapshot } }
export type Context = { host?: Host; live?: boolean; model: string; previous?: Checkpoint; next?: Checkpoint; clarify?: boolean; bindings?: Map<string,number> }

export function checkpointKey(model: string, versions: Map<string,string>, threshold: number | undefined, events: Event[], rules: Rule[]) {
  // Stop continuations narrow the set of project checks. Version their
  // facts separately so a narrower set preserves the session branch.
  const order = rules.filter(r => !r.project).map(r => [r.id, r.position])
  return hash(JSON.stringify(["context-9", model, [...versions].filter(([id])=>!id.startsWith("@")), order, threshold, events]))
}

export function localQuestion(rule: Rule): Question {
  return scenarioQuestion(rule.match, `Match [${rule.id}]`)
}

// One frame per event. Parent edges are acyclic. Closing a binding only
// affects later events, so a return can never re-enter this traversal.
export class Frame {
  readonly facts: Map<string,Fact>
  // Turn-scoped enforcement must survive even if a consequence retires
  // its own trigger. It never becomes evidence of enduring consent.
  private readonly obligations: Map<string,Fact>
  private readonly uncertain: Set<string>
  private readonly clarifying: boolean
  private readonly entered = new Map<string,string[]>()
  private readonly waiting = new Set<string>()
  private readonly answered = new Set<string>()
  private readonly closed = new Map<string,string>()
  private readonly byId: Map<string,Rule>
  private readonly last: Event
  private readonly at: number
  private readonly turn: number
  private readonly witnesses = new Map<string,string[]>()
  private readonly siblings = new Map<string, Rule[]>()
  clarify = false

  constructor(rules: Rule[], events: Event[], previous?: Checkpoint, private readonly versions = validate(rules)) {
    this.byId = new Map(rules.map(r => [r.id,r]))
    this.last = events.at(-1)!
    this.at = events.length - 1
    this.turn = turnStart(events)
    this.facts = new Map(structuredClone(previous?.facts ?? []))
    this.obligations = new Map(structuredClone(previous?.obligations ?? []).filter(([id,f]) =>
      f.at >= this.turn && (!f.version || f.version === versions.get(id))))
    this.uncertain = new Set(this.at === this.turn ? [] : previous?.uncertain)
    this.clarifying = !!previous?.clarifying
    for (const rule of rules) {
      if (!rule.context) continue
      if (rule.match === "_") this.siblings.set(rule.id, rules.filter(r =>
        r.match !== "_" && r.context?.on === rule.context!.on && r.parents?.includes(rule.parents![0]!)))
    }
  }

  // Never let a replacement parent silently adopt an older descendant.
  private drop(id: string) {
    const persistent = this.facts.delete(id)
    if (!this.obligations.delete(id) && !persistent) return
    for (const active of [this.facts,this.obligations]) for (const [child, fact] of active) {
      if (!fact.via.includes(id)) continue
      fact.via = fact.via.filter(p => p !== id)
      if (!fact.via.length) this.drop(child)
    }
  }

  ready(id: string, matched: Map<string, boolean | undefined>) {
    return this.siblings.get(id)?.every(r => matched.has(r.id)) !== false
  }

  // A missing answer is distinct from a negative. In particular an
  // undecided sibling cannot select a default or open a child path.
  gate(rule: Rule, matched: Map<string,boolean | undefined>, unavailableEvent: boolean): Match | undefined {
    const {id, context:c} = rule
    const event = this.last
    const skip = (reason:string, unknown = false): Match => ({
      id, source:unknown ? "unavailable" : "pruned", applicable:unknown ? undefined : false, reason
    })
    const prior = this.facts.get(id) ?? this.obligations.get(id)
    const parents = rule.parents ?? []
    // Dispatch on this event. Reaching Stop never changes which human
    // message or operation a match examines. A project branch can open
    // on the prompt or the first attempt to work on the project.
    const on = c ? (c.on === "question" ? event.kind === "stop" : c.on === event.kind)
      : rule.evidence ? rule.evidence.includes(event.kind) && !(id === projectRoot && prior && event.kind === "request")
      : rule.match ? event.kind === "stop"
      // An inherited effect belongs to the event that established its
      // parent. A transient router need not match again on the final reply.
      : !parents.length || parents.some(p=>!this.byId.get(p)?.context ||
          this.byId.get(p)!.context!.on === event.kind || matched.get(p) === true)
    if (!on) {
      if (!prior) return this.uncertain.has(id) ? skip("Prior observation unresolved",true) : skip("Waiting for another event")
      const active = (!c || !!rule.criteria) && prior.at >= this.turn
      return {id, source:"inherited", retained:prior.at + 1, applicable:active, reason:"Established earlier"}
    }
    // The next observation replaces a scoped match, including an
    // unresolved or negative answer. No new path can adopt the old score.
    if (!c) this.drop(id)
    this.uncertain.delete(id)
    const via = parents.filter(p => {
      const fact = this.facts.get(p)
      if (c?.later && (!fact || fact.at === this.at)) return false
      if (this.byId.get(p)?.context?.on === "question") {
        // The parent was matched when the agent spoke. Quoted words in
        // a later delivery cannot establish, select or veto that path.
        // A bundle of separate answers has no single reply to bind.
        if (!fact || fact.answered || event.replyTo === null) return false
        const open = [...this.facts].filter(([key,f]) =>
          this.byId.get(key)?.context?.on === "question" && !f.answered)
        if (fact.ambiguous || open.length !== 1) this.waiting.add(id)
      }
      return !!fact || !!this.byId.get(p)?.context && this.obligations.has(p) || matched.get(p) === true
    })
    if (parents.length && !via.length) {
      const unknown = parents.some(p => matched.get(p) === undefined)
      if (unknown && (!c || c.keep)) this.uncertain.add(id)
      return { ...skip("No established parent",unknown), parentBlocked:true }
    }
    if (this.waiting.has(id) && rule.match === "_") return skip("Ambiguous reply",true)
    // Only a live witness can be closed. In a DAG the named ancestor
    // may belong to a different path than the one supporting this match.
    if (c?.close && !this.supports(via,c.close)) return skip("No active path to close")
    this.entered.set(id,via)
    if ((c || rule.match) && (unavailableEvent || event.kind === "result" && event.success === undefined && !foregroundComplete(event) ||
        (event.kind === "stop" || event.kind === "prompt") && !event.text))
      return skip("Missing event evidence",true)
    const peers = this.siblings.get(id)
    if (peers) {
      if (peers.some(r => matched.get(r.id))) return skip("An explicit alternative matched")
      if (peers.some(r => matched.get(r.id) === undefined)) return skip("Unresolved alternative",true)
      return { id, source:"inherited", applicable:true, reason:"Local default" }
    }
    return undefined
  }

  private supports(via: string[], target: string) {
    const paths = new Set(via)
    for (const id of paths) {
      if (id === target && this.facts.has(id)) return true
      for (const p of this.facts.get(id)?.via ?? this.witnesses.get(id) ?? this.obligations.get(id)?.via ?? []) paths.add(p)
    }
    return false
  }

  observe(level: Rule[], matched: Map<string,boolean | undefined>, graph?: Map<string,Match>) {
    for (const rule of level) {
      const {id, context:c} = rule
      const via = this.entered.get(id)
      const old = this.facts.get(id)
      const node = graph?.get(id)
      if (!via) {
        if (old && node && !node.retained) node.retained = old.at + 1
        continue
      }
      if (this.waiting.has(id) && matched.get(id)) {
        this.clarify = true
        matched.set(id,undefined)
        if (node) node.reason = "Ambiguous reply"
      }
      if (matched.get(id) !== true) {
        if (old && node) node.retained = old.at + 1
        // An unresolved change cannot justify continuing to use an approval.
        if (matched.get(id) === undefined) {
          if (c?.close) this.closed.set(id,c.close)
          if (!c || c.keep) this.uncertain.add(id)
        }
        continue
      }
      if (c?.close) this.closed.set(id,c.close)
      if (rule.match !== "_") for (const p of via) {
        if (this.byId.get(p)?.context?.on === "question") this.answered.add(p)
      }
      // A transient routing node does not interrupt the chain of support.
      const support = [...new Set(via.flatMap(p => this.facts.has(p) || this.byId.get(p)?.evidence
        ? [p] : this.witnesses.get(p) ?? this.obligations.get(p)?.via ?? []))]
      this.witnesses.set(id,support)
      if (c?.keep || c?.on === "question") {
        const ambiguous = c.on === "question" && (support.length > 1 || old && !old.answered)
        this.drop(id)
        this.facts.set(id,{at:this.at,via:support,...(ambiguous && {ambiguous:true})})
      }
      if (!c || rule.criteria) this.obligations.set(id,{at:this.at,via:c?.close ? [] : support,
        ...(id.startsWith("@") && {version:this.versions.get(id)})})
    }
  }

  // A later question outside the configured graph also makes a
  // reply ambiguous. Never silently give that reply to the older question.
  async checkAddress(ask: Ask, threshold?:number, host?:Host) {
    if (this.last.kind !== "stop" || !this.last.text || this.last.incomplete) return
    const pending = [...this.facts].filter(([id,f]) => !f.answered && this.byId.get(id)?.context?.on === "question")
    const fresh = pending.filter(([,f]) => f.at === this.at)
    // Once we asked for disambiguation, a single newly asked question
    // supersedes competing unanswered questions. Keep genuine ambiguity
    // (two new questions or multiple subjects) unresolved.
    if (this.clarifying && fresh.length === 1 && fresh[0]![1].via.length <= 1) {
      delete fresh[0]![1].ambiguous
      for (const [id,f] of pending) if (f.at !== this.at) this.drop(id)
    }
    if (!pending.length || fresh.length) return
    const [score] = await ask(localInput(this.last,host), [
      scenarioQuestion("The agent asks the user for a reply")
    ])
    if (!no(score,threshold)) for (const [,fact] of pending) fact.ambiguous = true
  }

  established(id: string) {
    return this.facts.has(id)
  }

  finish(suppressed: Set<string>, context: Context, graph?: Map<string,Match>) {
    for (const id of suppressed) this.drop(id)
    // A close takes effect on the next event. Keep only the positions
    // needed for this verdict, separate from the durable checkpoint.
    delete context.bindings
    for (const [id, fact] of this.obligations) if (this.byId.get(id)?.context?.compare)
      (context.bindings ??= new Map()).set(id,fact.at)
    for (const id of this.answered) {
      const fact = this.facts.get(id)
      if (fact) fact.answered = true
    }
    for (const [source,id] of this.closed) if (!suppressed.has(source)) this.drop(id)
    for (const [id,fact] of this.facts) {
      if (fact.answered && ![...this.facts.values(), ...this.obligations.values()].some(child => child.via.includes(id))) this.drop(id)
    }
    if (graph) for (const node of graph.values()) if (node.retained && !this.facts.has(node.id) && !this.obligations.has(node.id)) delete node.retained
    return {
      ...(this.uncertain.size && {uncertain:[...this.uncertain]}),
      facts:[...this.facts], ...(this.obligations.size && {obligations:[...this.obligations]}),
      ...((this.clarify || this.clarifying && this.last.kind !== "stop") && {clarifying:true})
    }
  }
}
