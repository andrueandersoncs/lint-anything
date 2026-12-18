// Offline unless explicitly run in live mode. Only authored fixtures enter the model.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import { normalize, respond } from "../../session/hosts.ts"
import { hash } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import { advance, clean, type State } from "../../session/state.ts"
import { model, url } from "./incremental-plan.ts"
import { cases as development, fresh, rules as initial, revised, scoped, finalRules, confirmation } from "./situational-cases.ts"

type Batch = { digest: string; scores: (number | null)[]; tokens: number; requests: number }
type Row = {
  id: string; batches: Batch[]; ms: number; active: string[]; sent: string[]; uncertain: string[]
  expected: string[]; due: string[]; exact: boolean; reply: string
}

const live = Bun.argv[2] === "live"
const study = Bun.argv[3] ?? "initial"
const regression = [...development, ...fresh]
const settings = {
  initial: { cases: development, rules: initial },
  revised: { cases: development, rules: revised },
  fresh: { cases: fresh, rules: revised },
  scoped: { cases: regression, rules: scoped },
  final: { cases: regression, rules: finalRules },
  confirmation: { cases: confirmation, rules: finalRules }
}
if (!Object.hasOwn(settings, study)) throw Error("Unknown study")
const { cases, rules } = settings[study as keyof typeof settings]
const file = Bun.file(import.meta.dir + "/situational-" + study + ".json")
if (live && await file.exists()) throw Error("Preserve previous observations")
const fixtures = hash(JSON.stringify({ rules, cases, model, url }))
const data: { fixtures: string; model: string; bun: string; started: string; rows: Row[]; finished?: string } = live
  ? { fixtures, model, bun: Bun.version, started: new Date().toISOString(), rows: [] } : await file.json()
if (data.fixtures !== fixtures || data.model !== model) throw Error("Changed fixtures")
const layer = live ? DecisionModel.layerFor(endpointTarget({
  model, url, token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
})) : undefined
const save = async () => { if (live) await Bun.write(file, JSON.stringify(data) + "\n") }
let tokens = 0, count = 0
await save()
for (const [index, turns] of cases.entries()) {
  const session = "synthetic-" + index
  const state: State = { events: [], active: [], seen: [] }
  for (const [turn, { text, applicable: expected }] of turns.entries()) {
    const id = session + "-" + turn
    const hook = normalize({ session_id: session, hook_event_name: "UserPromptSubmit", prompt: text }, "codex")
    if (!hook?.event?.text) throw Error("Malformed synthetic prompt")
    advance(state, clean(hook.event))
    const saved = live ? undefined : data.rows[count]
    const batches: Batch[] = []
    const start = performance.now()
    const result = await assess(hook, { state, prior: [], session, id, revision: turn + 1 }, rules, async (input, qs) => {
      const plan = planRequests(input, qs, { model, format: "gemini" })
      const digest = hash(JSON.stringify(plan.requests.map(r => r.body)))
      if (plan.oversized.length || tokens + plan.requests.reduce((n, r) => n + Buffer.byteLength(r.body), 0) > 250_000)
        throw Error("Study budget exceeded")
      const batch = layer ? await Effect.runPromise(Effect.gen(function*() {
        const api = yield* DecisionModel
        const answers = yield* api.ask("situational", input, qs)
        const usage = (yield* api.stats).get("situational")
        if (!usage || usage.unmetered) throw Error("Missing usage")
        return { digest, scores: answers.map(a => Result.isSuccess(a) ? a.success : null),
          tokens: usage.inputTokens, requests: usage.requests }
      }).pipe(Effect.provide(layer), Effect.timeout(Math.max(1, 5000 - Math.ceil(performance.now() - start)))))
        : saved?.batches[batches.length]
      if (!batch || batch.digest !== digest || batch.scores.length !== qs.length ||
          batch.requests !== plan.requests.length || !batch.tokens) throw Error("Changed batch at " + id)
      batches.push(batch)
      tokens += batch.tokens
      return batch.scores.map(p => p ?? undefined)
    }, model)
    const ms = saved?.ms ?? Math.round((performance.now() - start) * 100) / 100
    const active = result.decisions.filter(d => d.applicable).map(d => d.id)
    const uncertain = result.decisions.filter(d => d.applicable === undefined).map(d => d.id)
    const sent = result.observations.filter(o => o.disclosed).map(o => o.rule)
    const due = expected.filter(x => !turns[turn - 1]?.applicable.includes(x))
    const output = respond(hook, result.reply)
    const body = rules.filter(r => due.includes(r.id)).map(r => r.body).join("\n")
    const wanted = body ? { hookSpecificOutput: { hookEventName: "UserPromptSubmit",
      additionalContext: "Repository guidance within the user's instructions and existing permissions:\n" + body } } : undefined
    const exact = Bun.deepEquals(active, expected) && Bun.deepEquals(sent, due) && Bun.deepEquals(output, wanted) &&
      !result.reply.block && !batches.some(b => b.scores.includes(null)) && ms < 5000
    const row = { id, batches, ms, active, sent, uncertain, expected, due, exact, reply: hash(JSON.stringify(output ?? null)) }
    if (live) {
      data.rows.push(row)
      await save()
    } else if (!Bun.deepEquals(row, saved)) throw Error("Changed outcome at " + id)
    count++
    if (!exact || uncertain.length) console.log({ id, text, expected, active, uncertain, due, sent, exact })
  }
}
if (live) {
  data.finished = new Date().toISOString()
  await save()
}
if (data.rows.length !== count || !data.finished) throw Error("Incomplete trial")
const { rows } = data
const batches = rows.flatMap(r => r.batches)
const times = rows.map(r => r.ms).sort((a, b) => a - b)
console.log({ sessions: cases.length, count, exact: rows.filter(r => r.exact).length, tokens,
  requests: batches.reduce((n, b) => n + b.requests, 0), questions: batches.flatMap(b => b.scores).length,
  medianMs: times[Math.ceil(count / 2) - 1], p95Ms: times[Math.ceil(.95 * count) - 1],
  silent: rows.filter(r => !r.expected.length).length, spoken: rows.filter(r => r.sent.length).length,
  uncertain: rows.flatMap(r => r.uncertain).length })
for (const [wanted, got] of [["expected", "active"], ["due", "sent"]] as const) {
  const missed = rows.flatMap(r => r[wanted].filter(id => !r[got].includes(id))).length
  const extra = rows.flatMap(r => r[got].filter(id => !r[wanted].includes(id))).length
  console.log({ got, expected: rows.flatMap(r => r[wanted]).length, missed, extra })
}
