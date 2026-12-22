import type { Decision, Event, Host, Reply, Rule } from "../session/types.ts"
import type { Match } from "../session/engine.ts"
import type { Observation } from "./sessions.ts"

export interface TraceSummary {
  id: string
  session: string
  host: Host | "helper"
  family?: "session" | "artifact"
  at: number // UTC milliseconds
  ms: number
  kind: string // prompt, request, result, stop, start, resume, cancel, review, history, ...
  continuation?: true // another human message in the same running turn
  title: string // short event preview
  matched: string[]
  sent: string[] // disclosed rule IDs
  rulesTouched: string[] // includes artifact rules and lifecycle actions
  guidance: number // total characters, including block, warning, learning etc.
  blocked: boolean
  learning: boolean
  lifecycle?: {rule: string; family: "session" | "artifact"; action: string; incident?: string}[]
  requests: number
  questions: number
  tokens: number
  unmetered: number
  cost: number | null // USD estimate, null if unavailable
  skipped?: string
  incomplete?: boolean
  modelErrors?: string[]
  modelRetries?: number
  registration?: string
  revision?: number
  delivery?: string
  versions?: Record<string, string>
  passes?: string[]
  violations?: string[]
  corrections?: string[]
  interventions?: string[]
  repeats?: string[]
  learned?: string[]
  artifacts?: string[]
  artifactRules?: string[] // Includes proposals, reviews and failed selectors.
  sessionRules?: string[]
  artifactVersions?: Record<string,string>
  artifactViolations?: string[]
  artifactInterventions?: string[]
  artifactPasses?: string[]
  artifactReviews?: string[]
  overlap?: string[][]
  fixes?: string[]
  offers?: number
}

export interface TraceEvent extends TraceSummary {
  event?: Event
  prefix?: Event[]
  followUp?: boolean
  annotated?: boolean
  steps: ({kind: string; at: number} & Record<string, unknown>)[]
  rules?: Rule[]
  decisions?: Decision[]
  observations?: Observation[]
  reply?: Reply // combined hook reply
  sessionReply?: Reply
  model?: string // opaque fingerprint
  incremental?: boolean
  graph?: Match[]
  // steps include model (see src/decision-model), assessment, artifact, learning, maintenance, lifecycle, etc.
}
export interface Annotation {
  family?: "session" | "artifact"
  key: string
  at: number
  id: string
  rule?: string
  question?: string
  expected?: Decision["verdict"]
  intervention?: "correct" | "incorrect"
  tag: "unrated" | "irrelevant" | "duplicate" | "mistimed" | "missing" | "incorrect" | "useful" | "trivial" | "unrelated" | "overlap"
  note: string
}
export interface Life {
  rule: string
  family: "artifact" | "session"
  stage: string // active, draft, candidate, review, examples, ...
  at: number // mtime
  text: string // project file contents
  path: string // relative
  condition?: string
  parents?: string[]
  status?: string
  support?: number // distinct sessions listed in this proposal
  direct?: boolean
  expires?: string
  evidence?: { kind: "support" | "conflict" | "exception"; session: string; origin?: string; scope?: string; incident?: string }[]
  candidate?: string
  correction?: string
  changed?: string[]
  conflicts?: string[]
  // Bounded preview for an explicitly authorized comparison. Never send a
  // selector command, supporting record or review history to this endpoint.
  preview?: { family: Life["family"]; rule: string; condition?: string; instruction: string;
    violation?: string; compliance?: string; limited?: boolean }
}
