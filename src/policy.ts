import { Effect, FileSystem, Path, Runtime, Schema } from "effect"

/**
 * A Markdown rule: everything the decision model is asked. The body after the frontmatter is the request's
 * text, sent exactly as written (the rule, and any framing or examples the author wants). The `select` shell
 * command finds what to judge itself and emits it as items; each item's text is one question. `criteria`
 * says what a yes (the item violates the rule) and a no mean for every question: without them a model may read yes as
 * "follows the rule" and invert every verdict.
 */
export interface Policy {
  readonly name: string
  readonly body: string
  readonly select: string
  readonly criteria: { readonly true: string; readonly false: string }
  // Optional hook routing. Standalone lint runs always select every policy.
  readonly match?: string
  readonly parents?: string[]
  readonly evidence?: Array<"prompt" | "request" | "result" | "stop">
}

export class PolicyError extends Schema.TaggedError<PolicyError>()("PolicyError", {
  message: Schema.String
}) {
  override readonly [Runtime.errorExitCode] = 2
}

const Frontmatter = Schema.Struct({
  select: Schema.optional(Schema.NonEmptyString),
  criteria: Schema.optional(Schema.Struct({
    true: Schema.optional(Schema.NonEmptyString),
    false: Schema.optional(Schema.NonEmptyString)
  }))
})

// Decode hook fields separately to preserve the existing CLI diagnostics and
// exact policy object shape for files with only select and criteria.
const Routing = Schema.Struct({
  match: Schema.optional(Schema.NonEmptyString.check(Schema.isMaxLength(2000), Schema.isPattern(/\S/))),
  parents: Schema.optional(Schema.Array(Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9_-]{0,79}$/)))),
  evidence: Schema.optional(Schema.NonEmptyArray(Schema.Literals(["prompt", "request", "result", "stop"])))
})

const frontmatterPattern = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s

export const parsePolicy = Effect.fn("parsePolicy")(function*(name: string, source: string) {
  const match = frontmatterPattern.exec(source)
  if (match === null) {
    return yield* new PolicyError({ message: `${name}: missing frontmatter` })
  }
  const body = source.slice(match[0].length)
  if (body.trim() === "") {
    return yield* new PolicyError({ message: `${name}: empty policy` })
  }
  const parsed = yield* Effect.try(() => Bun.YAML.parse(match[1] ?? "")).pipe(
    Effect.mapError((error) => new PolicyError({ message: `${name}: invalid frontmatter: ${String(error.message ?? error)}` }))
  )
  const fields = Object.keys(typeof parsed === "object" && parsed !== null ? parsed : {})
  const unknown = fields.filter(key => !(key in Frontmatter.fields) && !(key in Routing.fields))
  if (unknown.length > 0) {
    return yield* new PolicyError({
      message: `${name}: unknown frontmatter ${unknown.join(", ")}; a policy has select and criteria, and its body is everything else the model reads`
    })
  }
  const { select, criteria } = yield* Schema.decodeUnknownEffect(Frontmatter)(parsed).pipe(
    Effect.mapError((error) => new PolicyError({ message: `${name}: invalid frontmatter: ${error.message}` }))
  )
  if (select === undefined) {
    return yield* new PolicyError({ message: `${name}: frontmatter needs a select command that picks what the rule judges` })
  }
  if (criteria?.true === undefined || criteria.false === undefined) {
    return yield* new PolicyError({
      message: `${name}: frontmatter needs criteria with "true" (what an item that violates the rule is) and "false" (what one that follows it is)`
    })
  }
  const policy: Policy = {
    name,
    body,
    select,
    criteria: { true: criteria.true, false: criteria.false }
  }
  if (!fields.some(key => Object.hasOwn(Routing.fields, key))) return policy
  const route = yield* Schema.decodeUnknownEffect(Routing)(parsed).pipe(
    Effect.mapError(() => new PolicyError({ message: `${name}: invalid match, parents or evidence` }))
  )
  if (!route.match && !route.parents?.length) {
    return yield* new PolicyError({ message: `${name}: hook routing needs a match condition or at least one parent` })
  }
  if ([route.parents, route.evidence].some(values => values && new Set(values).size !== values.length)) {
    return yield* new PolicyError({ message: `${name}: list each parent and evidence kind only once` })
  }
  return {
    ...policy,
    ...(route.match === undefined ? {} : { match: route.match }),
    ...(route.parents === undefined ? {} : { parents: [...route.parents] }),
    ...(route.evidence === undefined ? {} : { evidence: [...route.evidence] })
  } satisfies Policy
})

/** Loads every `*.md` rule under `directory`. A missing or empty directory is an error. */
export const loadPolicies = Effect.fn("loadPolicies")(function*(directory: string) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const unreadable = () => new PolicyError({ message: `cannot read policies in ${directory}` })
  const entries = yield* fs.readDirectory(directory, { recursive: true }).pipe(Effect.mapError(unreadable))
  const files = entries.filter((entry) => entry.endsWith(".md")).sort()
  if (files.length === 0) {
    return yield* new PolicyError({ message: `no policies in ${directory}` })
  }
  return yield* Effect.forEach(files, (file) =>
    fs.readFileString(path.join(directory, file)).pipe(
      Effect.mapError(unreadable),
      Effect.flatMap((source) => parsePolicy(file.slice(0, -".md".length), source))
    ))
})
