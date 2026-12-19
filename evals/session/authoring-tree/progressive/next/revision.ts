import { parseRule, serialize, validate } from "../../../../../session/rules.ts"
import { candidate } from "./graph.ts"

export async function revision() {
  const rules = await candidate()
  const prepare = rules.find((r) => r.id === "la-session-prepare")!
  prepare.match =
    "The practice-ready signal was observed at any point this turn. Include subsequent successful and unsuccessful reviews. Exclude human requests to activate without final review or to skip learning."
  const record = rules.find((r) => r.id === "la-session-record")!
  record.match =
    "A practice-record, practice-leads or practice-conflict signal invites recording a practice. Include new reporting conventions and standing requests. Also include questions about retrying or disputing a submission."
  const parsed = rules.map((r) => parseRule(r.id, serialize(r)))
  validate(parsed)
  return parsed
}
