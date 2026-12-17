// Post-trial tariff lookup. Keep the original protocol and its fingerprint intact.
import { arms, drafts, profiles, sizes } from "./decision-fixtures.ts"
import { costs, trial } from "./decision-trial.ts"

const { data, optimization, scaling } = await trial("replay")
if (data.model !== "gemini-decision-2" || !data.finished || data.stopped ||
    data.batches.some(b => b.unmetered !== 0 || !Number.isSafeInteger(b.inputTokens) || b.inputTokens <= 0))
  throw Error("Pricing unavailable without a complete, metered Gemini Decision 2 ledger")

const usdPerMillion = 0.10
const usd = (tokens: number) => tokens * usdPerMillion / 1_000_000
const fmt = (n: number) => n.toFixed(6)
type Observation = { cost: { tokens: number } }
const tokens = (rows: Observation[]) => rows.reduce((n, row) => n + row.cost.tokens, 0)
const perThousand = (rows: Observation[]) => usd(tokens(rows)) * 1000 / rows.length
function table(headers: string[], rows: (string | number)[][]) {
  return [headers, headers.map(() => "---"), ...rows].map(r => "| " + r.join(" | ") + " |").join("\n")
}

// Preserve family order and paired draws from decision-report.ts. A sampled family
// can contain more than one event, so normalize after drawing the entire sample.
function contrast<T extends Observation>(
  rows: T[], family: (row: T) => string, variant: (row: T) => string, candidate: string, reference: string
) {
  const groups = [...Map.groupBy(rows, family).values()]
  const difference = (sample: T[]) => {
    const rate = (name: string) => perThousand(sample.filter(r => variant(r) === name))
    return rate(candidate) - rate(reference)
  }
  let seed = 23047
  const draws = Array.from({ length: 2000 }, () =>
    difference(groups.flatMap(() => groups[(seed = seed * 16807 % 2147483647) % groups.length]!))
  ).sort((a, b) => a - b)
  const percentile = (p: number) => draws[Math.ceil(draws.length * p) - 1]!
  const upper = percentile(.975)
  return [candidate + " − " + reference, fmt(difference(rows)), "[" + fmt(percentile(.025)) + ", " + fmt(upper) + "]",
    upper <= 0.01 ? "Yes" : "No"]
}

const total = costs(data.batches)
const proposals = costs(data.batches.filter(b => b.id.startsWith("proposal-")))
const scale = costs(data.batches.filter(b => !b.id.startsWith("proposal-")))
if (tokens(scaling) !== scale.tokens) throw Error("Scaling paths disagree with metered requests")
const price = (usage: typeof total) => [usage.requests, usage.tokens, usd(usage.tokens).toFixed(7)]
const variants = Object.keys(drafts)
const contrastHeaders = ["Comparison", "Δ USD / 1,000 events", "Paired 95% interval", "Within cost bound?"]

console.log(`# Gemini Decision 2 cost estimates

The [recorded trial](decision-report.md) used ${total.tokens.toLocaleString("en-US")} input tokens across ${total.requests} logical requests. At Google's standard paid rate, that usage would cost **$${usd(total.tokens).toFixed(7)}**. The [ledger](decision-observations.json) records usage for every request. Actual charges remain unknown because the ledger omits the billing tier, credits and any usage from additional retry attempts.

## Tariff and method

On 2026-12-17, after scoring, we checked [Google's Gemini API pricing](https://aistudio.google.com/docs/pricing#gemini-decision-2) for \`${data.model}\`. The standard paid price was $${usdPerMillion.toFixed(2)} per million input tokens. Eligible free-tier usage costs $0. Google counts the shared input once per request and adds the tokens for its questions. The model generates zero output tokens by design. The trial stored only the input count.

Google [released the model on December 15](https://aistudio.google.com/docs/changelog#12-15-2026). The [trial runner](decision-trial.ts) used the [Decisions API](https://aistudio.google.com/docs/decisions-api) at \`POST https://generativelanguage.googleapis.com/v1beta/decisions\`. The [adapter](../../src/decision-model.ts) sums \`usage.total_input_tokens\`. We multiply that count by the paid rate and divide by one million.

${table(["Recorded work", "Requests", "Input tokens", "USD"], [
  ["AC 3.4 including diagnostics", ...price(proposals)],
  ["AC 4.4", ...price(scale)],
  ["Total", ...price(total)]
])}

Per 1,000 events, we multiply each arm's estimated cost by 1,000 and divide by its evaluated event count. The [frozen protocol](decision-protocol.md) allows an increase of at most $0.01 per 1,000 events. We compare the upper endpoint of each paired 95% interval with that limit. Intervals use 2,000 paired bootstrap draws with seed 23047 and nearest-rank percentiles. They describe variation across these synthetic examples at the stated rate. Pricing was unavailable at scoring time, so this supplement leaves the original decisions in place.

## AC 3.4 · Match and verdict revisions

Each final proposal counts once. Each draft includes its own end-to-end decision path. Identical answers were shared across drafts and extra diagnostic calls are excluded here, so adding these rows would misstate trial usage. We resample whole task families across all drafts.

${table(["Draft", "Proposals", "Input tokens", "USD / 1,000 proposals"], variants.map(draft => {
  const rows = optimization.filter(r => r.draft === draft)
  return [draft, rows.length, tokens(rows), fmt(perThousand(rows))]
}))}

${table(contrastHeaders, variants.filter(d => d !== "original").map(d =>
  contrast(optimization, r => r.family, r => r.draft, d, "original")
))}

Only the criteria revision meets the cost bound. The match revision's point estimate falls below the limit, but its interval extends above it. The [quality results](decision-report.md#ac-34--match-and-verdict-revisions) still rule out promotion.

## AC 4.4 · Scaling

Each arm evaluates a prompt and a subsequent unrelated read for each of three profiles. C checks all leaves, D traverses the hierarchy in full and E reuses matching decisions. A read with no provider request counts as an event with zero model cost.

${table(["Leaves", "Arm", "Events", "Input tokens", "USD / 1,000 events"], sizes.flatMap(size => arms.map(arm => {
  const rows = scaling.filter(r => r.size === size && r.arm === arm)
  return [size, arm, rows.length, tokens(rows), fmt(perThousand(rows))]
})))}

Each draw resamples three profiles within one size, keeping both events and all arms together. At 1,000 leaves, E meets the cost bound against D. The [time reduction interval](decision-report.md#ac-44--hierarchical-scaling) still extends below the required 20% gain. Full traversal remains the default.

${table(["Leaves", ...contrastHeaders], sizes.flatMap(size => {
  const rows = scaling.filter(r => r.size === size)
  return [["D", "C"], ["E", "D"]].map(([a, b]) =>
    [size, ...contrast(rows, r => r.profile, r => r.arm, a!, b!)])
}))}

### Cost by profile

Each cell gives USD per 1,000 prompts / USD per 1,000 reads, extrapolated from one cold prompt and one warm read. Single and shared target one and three branches respectively. Routine targets none.

${table(["Leaves", "Profile", ...arms], sizes.flatMap(size => profiles.map(profile => [
  size, profile, ...arms.map(arm => scaling.filter(r => r.size === size && r.profile === profile && r.arm === arm)
    .map(r => fmt(perThousand([r]))).join(" / "))
])))}

## Reproduction

Run the following from the repository root. Replay checks the frozen source fingerprint (\`${data.fingerprint}\`) and ordered question digests using saved observations. It needs no credentials or network access.

\`\`\`sh
bun --no-env-file evals/session/pricing.ts | diff -u evals/session/pricing.md -
\`\`\``)
