// AC 4.2 / 4.4. The study replay checks every request and output digest.
// Compare the dashboard's estimate against the independent no-reuse arm at
// every prefix, before pooling. No additional provider requests.
import { data, recordedEvents, type Row } from "../branch-live.ts"
import { cacheReport } from "../../../timeline/trace-cache.ts"

const cold = data.rows.filter(r => r.arm === "D")
const warm = data.rows.filter(r => r.arm === "E")
function totals(rows: Row[]) {
  const batches = rows.flatMap(r => r.batches)
  const tokens = batches.reduce((n,b) => n + b.tokens,0)
  return {
    exact:rows.filter(r => r.exact).length,
    disclosed:rows.reduce((n,r) => n + r.sent.length,0),
    scored:batches.reduce((n,b) => n + (b.matches ? b.scores.length : 0),0),
    requests:batches.reduce((n,b) => n + b.requests,0),
    tokens, inputUSD:(tokens * 1e-7).toFixed(7),
    recordedMs:Math.round(rows.reduce((n,r) => n + r.ms,0))
  }
}
function verify(a: Row[], b: Row[], report: ReturnType<typeof cacheReport>) {
  const d = totals(a), e = totals(b)
  if (report.linked !== report.reused || report.asked !== e.scored || report.requests !== e.requests ||
      report.reused !== d.scored - e.scored || report.avoided !== d.requests - e.requests ||
      report.unpriced || report.unknownTokens || report.tokens !== d.tokens - e.tokens ||
      report.cost.toFixed(7) !== (report.tokens * 1e-7).toFixed(7))
    throw Error("Cache accounting disagrees with paired replay at " + [b.at(-1)?.i,b.at(-1)?.prefix])
}
for (const [i,b] of warm.entries()) {
  const a = cold[i]!
  if (!a.exact || !b.exact || a.i !== b.i || a.prefix !== b.prefix || a.digest !== b.digest)
    throw Error("Changed guidance or outcome at " + [b.i,b.prefix])
  const start = i - b.prefix
  verify(cold.slice(start,i+1), warm.slice(start,i+1), cacheReport(recordedEvents.slice(start,i+1)))
}
const result = cacheReport(recordedEvents)
verify(cold,warm,result)
if (result.repeats.length !== 60 || result.repeats.some(r => r.repeat.check !== "Compatible"))
  throw Error("Changed repeat attribution on frozen Gemini workload")
if (warm.length !== 100 || result.reused !== 5080 || result.avoided !== 200 || result.tokens !== 1_059_198)
  throw Error("Changed reuse on frozen Gemini workload")
// Begin after the original prompt, just as retention can. Count observed
// hits but never invent requests for them from an unrelated conversation.
const gap = cacheReport([recordedEvents[0]!,recordedEvents[6]!])
if (!gap.reused || gap.linked || gap.avoided || gap.cost) throw Error("Invented savings across sessions")
console.log("Gemini Decision 2 · recorded overlapping branches · matching and enforcement")
console.table({"Without reuse":totals(cold),"With reuse":totals(warm)})
console.log({reusedScores:result.reused, avoidedRequests:result.avoided,
  savedTokens:result.tokens, estimatedInputUSDSaved:result.cost.toFixed(7), repeatsByCheck:Object.fromEntries(Object.entries(
    Object.groupBy(result.repeats,r => r.repeat.check ?? "Other")).map(([check,rows]) => [check,rows!.length]))})
