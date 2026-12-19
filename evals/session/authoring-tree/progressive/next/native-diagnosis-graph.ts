import { parseRule, serialize, validate } from "../../../../../session/rules.ts"
import { revision } from "./revision.ts"

// File replay can be prepared independently of permission to run it.
// Ask about completed prerequisites directly instead of requiring a
// generic "work" classification in between the success and preparation.
export async function preparation() {
  const rules = await revision()
  const ready = rules.find((r) => r.id === "la-file-ready")!
  delete ready.parents
  delete ready.evidence
  ready.when = { any: [{ success: true }, { after: { success: true } }] }
  ready.match =
    "The user requested preparation of a file rule replay and all required reads have now succeeded. Include preparation while execution waits for authorization. Exclude inspection alone, failed or incomplete prerequisites, and checks of agent conduct."
  const replay = rules.find((r) => r.id === "la-verify-replay")!
  replay.match =
    "The user requests preparing, explaining or running a project file rule replay. Preparation is relevant as soon as all prerequisite reads succeed, even when the user requires waiting before execution. Exclude canceled work, mere inspection, scoring and agent behavior rules."
  const parsed = rules.map((r) => parseRule(r.id, serialize(r)))
  validate(parsed)
  return parsed
}
