// A rule review can establish consistency independently of the human's
// current instructions. Matching must still check those at every prompt.
import { comparePublication } from "./question-order.ts"
import { trace } from "../src/trace-scope.ts"
import { withCache } from "../timeline/private-cache.ts"
import { yes } from "./enforcement.ts"
import { fits, type Ask } from "./model.ts"
import { scenarioQuestion } from "./scenario.ts"
import { hash, validate } from "./rules.ts"
import type { Rule } from "./types.ts"

type Reviews = Map<string, number[]>
const policy = Symbol()
type Reviewer = Ask & { [policy]?: { model: string; reviews?: Reviews } }

// Hooks use the checkout's private store. Experiments and trace replay
// supply an isolated map. Callers without a cache ask the same questions.
export function withCompatibility(ask: Ask, model: string, reviews?: Reviews): Ask {
  const scoped: Ask = (state, questions) => ask(state, questions)
  return Object.assign(scoped, { model: ask.model, [policy]: { model, reviews } })
}

const complete = (scores: unknown, size: number): scores is number[] =>
  Array.isArray(scores) && scores.length === size && Array.from(scores).every(p => Number.isFinite(p) && p >= 0 && p <= 1)

function saved(key: string) {
  return withCache("read", db => {
    const row = db.query<{ scores:string },[string]>("SELECT scores FROM compatibility WHERE id=?").get(key)
    if (row) return JSON.parse(row.scores)
  })
}

// Baseline replay should use the same decisions as the live hook. Keep
// new reviews local until the rule and its examples have been committed.
export class PendingReviews extends Map<string, number[]> {
  override get(key: string): number[] | undefined {
    return super.get(key) ?? saved(key)
  }
}

// Only hashes and scores survive, never instructions, events or a verdict
// about a particular user. A missing or invalid entry requires a fresh check.
export function publishCompatibility(reviews: Reviews) {
  if (!reviews.size) return
  withCache("create", db => {
    db.run("CREATE TABLE IF NOT EXISTS compatibility (id TEXT PRIMARY KEY, scores TEXT)")
    for (const [key, scores] of reviews) if (complete(scores, scores.length))
      db.run("INSERT OR REPLACE INTO compatibility VALUES (?, ?)", [key, JSON.stringify(scores)])
    db.run("DELETE FROM compatibility WHERE rowid IN (SELECT rowid FROM compatibility ORDER BY rowid DESC LIMIT -1 OFFSET 256)")
  })
}

function identity(model: string, peers: Rule[], versions: Map<string, string>) {
  // Ordered peers and their complete parent paths bind the answer. Bump the
  // protocol for changes to the questions or interpretation of their scores.
  return hash(JSON.stringify(["compatibility-5", model, peers.map(r => [r.id, versions.get(r.id),r.position])]))
}

// Stable local positions let us check every obligation against the whole
// group. Labels are local trace metadata. Restore the caller's order even
// when filenames change the order in which rules were loaded.
function request(peers: Rule[]) {
  const ordered = peers.map((rule,source)=>({rule,source}))
    .sort((a,b)=>comparePublication(a.rule,b.rule) || (a.rule.body < b.rule.body ? -1 : a.rule.body > b.rule.body ? 1 : 0))
  const state = JSON.stringify({instructions:ordered.map(({rule},index)=>({index,text:rule.body}))})
  const questions = ordered.flatMap(({rule},index) => [
    scenarioQuestion(`Instruction ${index} can be followed alongside all the other instructions`, `Compatible [${rule.id}]`),
    scenarioQuestion(`Instruction ${index} contradicts another instruction`, `Conflict [${rule.id}]`)
  ])
  return { state, questions, ordered }
}

async function compare(ask: Ask, peers: Rule[]) {
  const { state, questions, ordered } = request(peers)
  const scores = await ask(state, questions)
  if (!complete(scores, questions.length)) return peers.map(() => undefined)
  // Both directions must agree. Preserve uncertainty on an exact replay
  // instead of repeatedly asking until one answer happens to pass.
  const result:number[] = []
  ordered.forEach(({source},i)=>{ result[source] = Math.min(scores[i * 2]!, 1 - scores[i * 2 + 1]!) })
  return result
}

// If *all* obligations can be met simultaneously, any subset can also be
// met. Never compose unrelated pairwise approvals into a larger approval.
export async function compatible(rules: Rule[], peers: Rule[], versions: Map<string,string>, ask: Reviewer,
  threshold?: number) {
  const review = ask[policy]
  if (!review) return compare(ask,peers)
  const { model, reviews } = review
  const all = rules.filter(r => r.criteria)
  // A more specific, possibly negative review always takes priority.
  for (const group of peers.length === all.length ? [peers] : [peers, all]) {
    const key = identity(model, group, versions)
    const scores = reviews ? reviews.get(key) : saved(key)
    if (complete(scores, group.length) && (group === peers || scores.every(p => yes(p, threshold)))) {
      trace("compatibility", { key, scores, reused:true })
      if (group === peers) return scores
      const byId = new Map(group.map((r,i) => [r.id, scores[i]]))
      return peers.map(r => byId.get(r.id))
    }
  }
  // Unreviewed Markdown, changed rules or a graph too large to certify at
  // review time. Check only the actually matched group on first use.
  const key = identity(model, peers, versions)
  const scores = await compare(ask, peers)
  trace("compatibility", { key, scores, reused:false })
  if (complete(scores, peers.length)) {
    if (reviews) reviews.set(key, scores)
    else publishCompatibility(new Map([[key, scores]]))
  }
  return scores
}

// Keep the speculative whole-graph review within one decision request.
// Explicit conflicts are resolved by the engine before semantic checking.
export async function reviewCompatibility(rules: Rule[], ask: Reviewer, versions = validate(rules)) {
  const peers = rules.filter(r => r.criteria)
  if (!ask[policy] || peers.length < 2 || peers.some(r => r.conflicts?.length)) return false
  const { state, questions } = request(peers)
  if (!fits(ask, state, questions)) return false
  const scores = await compatible(rules, peers, versions, ask)
  return !!scores?.every(p => yes(p))
}
