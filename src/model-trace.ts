import { Cause, Effect, Exit, Result } from "effect"
import { HttpClientError } from "effect/http"
import type { DecisionModelError, Format, Model, Question, Unanswered } from "./decision-model.ts"
import { trace, tracing } from "./trace-scope.ts"

// A logical question can be cached, duplicated, used as padding, batched
// differently by two providers, or never sent. Indices always refer to the
// original questions, even on the secondary path of a cascade.
interface Answers {
  scores: (number | null)[]
  errors: (string | null)[]
}
interface Attempt {
  started: number
  ms: number
  status: number | null
  error?: string
}
export interface Attachment {
  type: string
  bytes: number
  digest: string
}
export interface RequestTrace extends Answers {
  indices: number[]
  padding: number[]
  digest: string
  bytes: number
  tokens: number | null
  attempts: Attempt[]
  payload?: object
  media?: Attachment[]
}
export interface ProviderTrace extends Answers {
  role: "primary" | "secondary"
  key: string
  model: string
  format: Format
  inputTokenPrice?: number
  indices: number[]
  cached: number[]
  duplicates: [number, number][]
  requests: RequestTrace[]
  // The cache's fingerprints remain useful even if nothing was sent.
  media?: Record<number, Attachment[]>
}
export interface ModelTrace extends Answers {
  source: string
  state: string
  questions: (Pick<Question, "instructions" | "criteria" | "label"> & { mediaCount?: number })[]
  providers: ProviderTrace[]
  cascade?: { low: number; high: number; combine: "mean" | "custom" }
  started: number
  ms: number
  status: "ok" | "failed" | "interrupted"
}

type Answer = Result.Result<number, Unanswered>
type Ask = (source: string, state: string, questions: readonly Question[], record?: ModelTrace) =>
  Effect.Effect<readonly Answer[], DecisionModelError>

const elapsed = (start: number) => Math.round((performance.now() - start) * 100) / 100
const digest = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")
const pending = (size: number): Answers => ({
  scores: Array(size).fill(null), errors: Array(size).fill("unavailable")
})

export function answered(record: Answers, index: number, answer: Answer) {
  if (Result.isSuccess(answer)) {
    record.scores[index] = answer.success
    record.errors[index] = null
  } else record.errors[index] = answer.failure._tag
}

export function observe(ask: Ask, cascade?: ModelTrace["cascade"]) {
  return (source: string, state: string, questions: readonly Question[]) => {
    if (!tracing()) return ask(source, state, questions)
    return Effect.suspend(() => {
      const start = performance.now()
      const record: ModelTrace = {
        source, state, started: Date.now(), ms: 0, status: "ok", cascade,
        questions: questions.map(({ instructions, criteria, media, label }) => ({
          ...label && {label},
          instructions, ...(criteria && {criteria:{true:criteria.true, false:criteria.false}}),
          ...(media?.length ? { mediaCount: media.length } : {})
        })),
        providers: [], ...pending(questions.length)
      }
      return ask(source, state, questions, record).pipe(Effect.onExit(exit => Effect.sync(() => {
        record.ms = elapsed(start)
        if (Exit.isSuccess(exit)) exit.value.forEach((result, i) => answered(record, i, result))
        else record.status = Cause.hasInterruptsOnly(exit.cause) ? "interrupted" : "failed"
        trace("model", record)
      })))
    })
  }
}

export function provider(record: ModelTrace | undefined, model: Model, secondary?: number[]) {
  if (!record) return
  const indices = secondary ?? record.questions.map((_, i) => i)
  const entry: ProviderTrace = {
    role: secondary ? "secondary" : "primary", model: model.model, format: model.format,
    // cacheKey can contain the endpoint URL, account and user-supplied parameters.
    key: digest(model.cacheKey), inputTokenPrice: model.inputTokenPrice,
    indices, cached: [], duplicates: [], requests: [], ...pending(indices.length)
  }
  record.providers.push(entry)
  return entry
}

// Capture the provider's actual field names, wire ids and criterion encoding,
// including padding. Replace binary fields with the SHA-256 of the *sent*
// bytes. A file can change between the cache lookup and serialization.
function describeBody(request: RequestTrace, body: string, format: Format) {
  const payload = JSON.parse(body)
  const media: Attachment[] = []
  function replace(data: string, type?: string) {
    if (!type) {
      const header = /^data:([\w+./-]+);base64,/.exec(data)
      if (!header) throw Error()
      type = header[1]!
      data = data.slice(header[0].length)
    }
    const bytes = Buffer.from(data, "base64")
    const digest = new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
    media.push({ type, bytes: bytes.byteLength, digest })
    return "[attachment " + media.length + "]"
  }
  if (format === "system-one") {
    for (const key of ["images", "audio", "videos"])
      if (payload[key]) payload[key] = payload[key].map((value: string) => replace(value))
  } else if (Array.isArray(payload.input)) {
    if (format === "gemini") {
      for (const block of payload.input) {
        if (block.type !== "text") block.data = replace(block.data, block.mime_type)
      }
    } else {
      for (const message of payload.input) for (const block of message.content) {
        if (block.type !== "input_text") block.image_url = replace(block.image_url)
      }
    }
  }
  if (media.length) request.media = media
  request.payload = payload
}

export function batch(record: ProviderTrace, body: string, indices: number[], padding: number[]) {
  const request: RequestTrace = {
    digest: digest(body), bytes: Buffer.byteLength(body), tokens: null, attempts: [],
    indices, padding, ...pending(indices.length)
  }
  try { describeBody(request, body, record.format) } catch { /* Never fall back to the raw body. */ }
  record.requests.push(request)
  return request
}

// Install inside retryTransient. Each subscription measures the actual
// transport including the body read, excluding subsequent backoff. Never
// store headers, URLs, media contents, or provider error bodies/messages.
export function trackAttempt<A extends { status: number }, E, R>(
  request: RequestTrace, work: Effect.Effect<A, E, R>
) {
  return Effect.suspend(() => {
    const start = performance.now()
    const attempt: Attempt = { started: Date.now(), ms: 0, status: null }
    request.attempts.push(attempt)
    return work.pipe(Effect.onExit(exit => Effect.sync(() => {
      attempt.ms = elapsed(start)
      if (Exit.isSuccess(exit)) {
        attempt.status = exit.value.status
        return
      }
      const cause = Exit.findError(exit)
      if (Result.isFailure(cause)) attempt.error = Exit.hasInterrupts(exit) ? "interrupted" : "failed"
      else if (HttpClientError.isHttpClientError(cause.success)) {
        const reason = cause.success.reason
        attempt.error = reason._tag
        if (reason._tag === "StatusCodeError") attempt.status = reason.response.status
      } else attempt.error = Cause.isTimeoutError(cause.success) ? "timeout" : "failed"
    })))
  })
}
