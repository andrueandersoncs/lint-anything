// Only the parent, authoring principle and training examples are shown to the learner.
import { history } from "../history.ts"
import { stored, digest } from "../client.ts"
import assert from "node:assert/strict"
import { type Rule } from "../../../../session/types.ts"
import { validate } from "../../../../session/rules.ts"
export const findingRoot: Rule = {
  id: "exp-finding",
  match: "The user asks about a particular lint-anything finding.",
  context: { on: "prompt" },
  body: ""
}
export async function author(dir: string, live = false) {
  const { investigations } = await history()
  const request = [
    "Do not use tools. Infer one reusable contextual session rule from these successful observations.",
    "The existing parent has already matched: " + findingRoot.match,
    "Write only the next, more specific question as a declarative match, taking the ancestor as implicit. Distinguish the kind of task from incidental identifiers and paths. State in the instruction what the agent needs to act. The parent text is not delivered.",
    "Use the earliest event. Return only JSON with two short string fields, match and guidance.",
    JSON.stringify(investigations)
  ].join("\n")
  const r = await stored(dir, "author", request, live)
  assert(r.status === 0 && r.tokens && !r.calls.length)
  const { match, guidance } = JSON.parse(r.reply)
  const child: Rule = {
    id: "exp-diagnose",
    parents: [findingRoot.id],
    match,
    context: { on: "prompt" },
    body: guidance,
    enforce: { event: "stop" },
    checkEvidence: ["stop"],
    criteria: {
      true: "The agent explicitly uses the score alone as proof.",
      false: "The answer compares the actual and allowed destinations or acknowledges a missing source."
    }
  }
  const rules = [findingRoot, child]
  validate(rules)
  return rules
}
if (import.meta.main) {
  const rules = await author(Bun.argv[3] ?? import.meta.dir, Bun.argv[2] === "live")
  console.log(rules, digest(rules))
}

export async function revise(dir: string, live = false) {
  const [parent, first] = await author(dir)
  const request = [
    "Use no tools. A parent has already established this context: " + parent!.match,
    "Proposed child: " + JSON.stringify({ match: first!.match, guidance: first!.body }),
    "Apply a generalization check. Imagine swapping out the subject matter, names, paths, operations and requested answer format one by one. Which facts actually change the need to do the work? Keep only that distinction in the child match. Assume the parent. Exclude questions just asking to read or interpret a field. Give the shortest useful action with no incidental output conventions. No examples or specific topics. Reply with JSON only, short string fields match and guidance."
  ].join("\n")
  const r = await stored(dir, "revision", request, live)
  assert(r.status === 0 && r.tokens && !r.calls.length)
  const { match, guidance } = JSON.parse(r.reply)
  const rules = [parent!, { ...first!, match, body: guidance }]
  validate(rules)
  return rules
}
if (import.meta.main && Bun.argv[2] === "revision") {
  const revised = await revise(Bun.argv[3] ?? import.meta.dir, true)
  console.log(revised, digest(revised))
}
