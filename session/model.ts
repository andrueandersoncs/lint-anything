import { Effect, Result } from "effect"
import { DecisionModel, type Question } from "../src/decision-model.ts"

export type Ask = (state: string, questions: readonly Question[]) => Promise<(number | undefined)[]>

// Keep the configured provider, cascade, batching and limits. Live evidence
// never enters the artifact answer cache. Cancel in-flight calls on timeout.
export function withModel<T>(run: (ask: Ask, modelKey: string) => Promise<T>, timeoutMs = 5000,
  signal?: AbortSignal, questionDeadline?: AbortSignal): Promise<T> {
  return Effect.runPromise(Effect.gen(function*() {
    const model = yield* DecisionModel
    return yield* Effect.tryPromise({
      try: signal => run(async (state, questions) => {
        signal.throwIfAborted()
        const cancel = questionDeadline ? AbortSignal.any([signal, questionDeadline]) : signal
        const answers = await Effect.runPromise(model.ask("session", state, questions), { signal: cancel })
        return answers.map(answer => Result.isSuccess(answer) ? answer.success : undefined)
      }, model.target.cacheKey),
      catch: error => error
    })
  }).pipe(Effect.provide(DecisionModel.layer()), Effect.timeout(timeoutMs)), { signal })
}
