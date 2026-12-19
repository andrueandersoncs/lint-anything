// Change only the predicates in ordinary Markdown. Use the installed parser
// and preserve the chronological guards on paths opened by helper results.
import { parseRule, serialize, validate } from "../../../../../session/rules.ts"
import type { Rule } from "../../../../../session/types.ts"

const scopes: Record<string, string> = {
  "use-cache":
    "The user asks about lint-anything cost, prediction reuse, cache keys, expiration, disabling the cache or clearing it.",
  "use-config--cascade": "The user asks how two decision models work together or how to set up secondary inference.",
  labels:
    "The user wants to construct labels or measure performance against labeled items. Include preparing a labeled development record for selector output.",
  "verify-labels":
    "Creating labels for individual items, labeling conventions, disputes or dataset splits. Exclude requirements for submitting an already drafted file rule.",
  "files-structure":
    "The user needs AST extraction, function boundaries, the bundled source selection utilities, or processing structured search output including multiline matches and encoded bytes.",
  "files-draft":
    "The user requests writing a new project content policy in Markdown or designing a new violation criterion. Exclude working with a previously written draft, preparing examples, running a replay or submitting a file rule.",
  "files-candidate":
    "A tentative convention about project files needs to be recorded or its pending candidate needs an update. Exclude expectations about the agent's work, routine file rule verification and revisions of existing checks.",
  design:
    "The user is designing, explaining or testing a lint-anything session rule, including its YAML, dependencies, event order, activation conditions or verdict. Exclude rules about file contents.",
  "session-draft":
    "The user needs the definition or Markdown syntax of a session rule, including how to define a routing parent or declare incompatible agent behaviors. Exclude requests solely for examples or execution.",
  "session-timing":
    "The user asks for an agent behavior rule with a specific trigger or sequence, including prerequisite operations, event order or distinguishing early guidance from later enforcement. Exclude file policies and requests only for examples.",
  "session-review":
    "The user requests testing, verification or repair of an agent behavior rule, or a required read for such verification succeeded. Exclude requests only to write examples. Wait for the required material.",
  collect:
    "Questions about learning agent practices from live user feedback. Include handling or expiration of invitations, practice leads and evidence for a pending practice.",
  "session-live":
    "A practice invitation is present, or the user asks about using a Session practices invitation or extracting instructions on agent behavior. Include expired or unused invitations.",
  "session-record":
    "Processing a practice lead, or discussing how to record, support or dispute an agent practice, including how many independent sessions are needed. Exclude file rule maintenance.",
  "verify-overlap":
    "Detecting or consolidating duplicate file rules, including what evidence is required before merging equivalent policies.",
  "verify-optimize":
    "An existing file rule or selector needs refinement because of missed violations or false alarms. Include failed development trials, when to stop and what to record.",
}
export function revise(input: Rule[], names = Object.keys(scopes)): Rule[] {
  const rules = structuredClone(input)
  for (const name of names) {
    const match = scopes[name]!
    const rule = rules.find((r) => r.id === "la-" + name)!
    const before = rule.match
    rule.match = match
    if (before && rule.when) rule.when = JSON.parse(JSON.stringify(rule.when, (_, v) => (v === before ? match : v)))
  }
  const parsed = rules.map((r) => parseRule(r.id, serialize(r)))
  validate(parsed)
  return parsed
}

// Hold live learning and history branches constant while testing narrower
// subject knowledge about providers, extraction and file consolidation.
export const narrow = (rules: Rule[]) =>
  revise(rules, ["use-config--cascade", "use-cache", "files-structure", "verify-overlap"])
