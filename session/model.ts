import { content } from "./batch.ts"
import { Effect, Result } from "effect"
import { DecisionModel, planSessionRequests, requestPlanner, type Model, type Question } from "../src/decision-model.ts"

export type Ask = {
  (state: string, questions: readonly Question[]): Promise<(number | undefined)[]>
  model?: Pick<Model, "format" | "model">
  onOversize?: () => void
}

// One review, one provider. Share only identical evidence and ordered
// questions between the baseline and proposed graph. Never persist answers
// across reviews or reuse partial scores, including failed requests.
export function reviewEvidence(provider: Ask, reuse = true): Ask {
  const cache = new Map<string, ReturnType<Ask>>()
  const checked: Ask = async (state, questions) => {
    const key = reuse ? JSON.stringify([state,content(questions)]) : undefined
    const saved = key && cache.get(key)
    if (saved) return saved
    const pending = provider(state, questions).then(scores => {
      if (scores.length !== questions.length || scores.some(x => x === undefined || !Number.isFinite(x) || x < 0 || x > 1))
        throw Error("Unavailable review evidence")
      return scores
    })
    if (key) cache.set(key,pending)
    try { return await pending }
    catch (error) {
      if (key) cache.delete(key)
      throw error
    }
  }
  checked.model = provider.model
  return checked
}

// Check the complete provider request, including escaping and question text.
// Splitting questions alone cannot help if the shared evidence is too large.
export function fits(ask: Ask, state: string, questions: readonly Question[]) {
  const plan = planSessionRequests(state, questions, ask.model)
  return !plan.oversized.length && plan.requests.length === 1
}

// Each comparison is independent. Keep whole subjects and their local
// indices together, and restore source order before interpreting scores.
export async function compare<T>(ask: Ask, items: T[], limit: number,
  request: (batch: T[]) => [string, Question[]]): Promise<number[]> {
  async function run(batch: T[]): Promise<number[]> {
    const [state, questions] = request(batch)
    if (!fits(ask, state, questions)) {
      if (batch.length === 1) throw new Error("Comparison too large")
      const middle = Math.floor(batch.length / 2)
      return (await Promise.all([run(batch.slice(0, middle)), run(batch.slice(middle))])).flat()
    }
    const scores = await ask(state, questions)
    const valid = scores.filter((p): p is number => typeof p === "number" && p >= 0 && p <= 1)
    if (scores.length !== questions.length || valid.length !== questions.length)
      throw new Error("Incomplete comparison")
    return valid
  }
  const batches = []
  for (let i = 0; i < items.length; i += limit) batches.push(run(items.slice(i, i + limit)))
  return (await Promise.all(batches)).flat()
}

// Keep the configured provider, cascade, batching and limits. Live evidence
// never enters the artifact answer cache. Cancel in-flight calls on timeout.
export function withModel<T>(run: (ask: Ask, modelKey: string) => Promise<T>, timeoutMs = 5000,
  signal?: AbortSignal, questionDeadline?: AbortSignal): Promise<T> {
  return Effect.runPromise(Effect.gen(function*() {
    const model = yield* DecisionModel
    return yield* Effect.tryPromise({
      try: signal => {
        const ask: Ask = async (state, questions) => {
          signal.throwIfAborted()
          const cancel = questionDeadline ? AbortSignal.any([signal, questionDeadline]) : signal
          const answers = await Effect.runPromise(model.ask("session", state, questions).pipe(
            Effect.provideService(requestPlanner, planSessionRequests),
            Effect.tapError(error => Effect.sync(() => {
              if (error.overContext) ask.onOversize?.()
            }))
          ), { signal: cancel })
          if (answers.some(a => Result.isFailure(a) && a.failure._tag === "RequestTooLarge")) ask.onOversize?.()
          return answers.map(answer => Result.isSuccess(answer) ? answer.success : undefined)
        }
        ask.model = { model: model.target.model, format: model.target.format }
        return run(ask, model.target.cacheKey)
      },
      catch: error => error
    })
  }).pipe(Effect.provide(DecisionModel.layer()), Effect.timeout(timeoutMs)), { signal })
}
