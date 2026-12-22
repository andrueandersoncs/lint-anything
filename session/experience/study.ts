// Prospective evaluation on fresh sessions. Discovery examples never
// cast votes for the benefit of their own instruction.
import type { Database } from "bun:sqlite"
import { hash } from "../rules.ts"
import { withCache } from "../../timeline/private-cache.ts"
import { advice, applicable, type Goal, type Form } from "./query.ts"

type Arm = "observe" | "control" | "trial" | "active" | "suspended"
type Stage = "collecting" | "testing" | "active" | "suspended"
export type Result = {
  outcome: "direct" | "recovery" | "retry" | "miss" | "other"
  calls: number
  first?: Form
  last?: Form
}
type Subject = { node: string; key: string; session: string; target: string }
export type Enrollment = Subject & { arm: Arm; generation: string; tip?: Form }
type Sample = Result & { session: string; target: string; arm: Arm }
type Study = { node?: string; stage: Stage; pending?: number; samples: Sample[]; tip?: Form; failed?: Form }
const lifetime = 30 * 86_400_000

function load(db: Database, key: string) {
  const row = db.query<{ study: string }, [string]>("SELECT study FROM experience WHERE id=?").get(key)
  const study: Study = row ? JSON.parse(row.study) : { stage: "collecting", samples: [] }
  return { study, generation: hash(row?.study ?? "") }
}

export function enroll(db: Database, subject: Subject, task: Goal): Enrollment | undefined {
  const { study, generation } = load(db, subject.key)
  const { samples, tip, stage, failed } = study
  if (study.pending || (tip && !applicable(tip, task)) || (failed && !applicable(failed, task))) return
  // No training sessions or targets in either evaluation arm.
  if (
    samples.some((s) => s.session === subject.session || (stage !== "active" && s.target === subject.target))
  )
    return
  const schedule = ["control", "trial", "trial", "control"] as const
  const arm =
    stage === "collecting"
      ? "observe"
      : stage === "testing"
        ? schedule[samples.filter((s) => s.arm !== "observe").length]
        : stage
  if (!arm) return
  // Commit the assignment before disclosure. A vanished Stop, superseding
  // prompt or unsupported outcome cannot be replaced by a more convenient
  // observation. Never run two concurrent trials for the same lesson.
  if (arm !== "observe" && arm !== "suspended") {
    study.pending = Date.now()
    const source = JSON.stringify(study)
    db.run("UPDATE experience SET study=? WHERE id=?", [source, subject.key])
    return { ...subject, generation: hash(source), arm, tip }
  }
  return { ...subject, generation, arm, tip }
}

function update(study: Study, sample: Sample): Stage {
  const { arm, outcome, first, last } = sample
  const same = (a?: Form, b?: Form) => !!a && !!b && Bun.deepEquals(a, b)
  const { samples, tip, failed } = study
  samples.push(sample)
  if (arm === "observe") {
    if (outcome !== "recovery") return "suspended"
    if (!tip) {
      study.tip = last
      study.failed = first
      return "collecting"
    }
    return same(first, failed) && same(last, tip) ? "testing" : "suspended"
  }
  // A successful example of the supposedly broken form, an unexpected
  // remedy, or a failed guided attempt invalidates the candidate.
  if (!same(last, tip) || same(last, failed)) return "suspended"
  if (arm === "active") return outcome === "direct" ? "active" : "suspended"
  const repeated = (outcome === "recovery" || outcome === "retry") && same(first, failed)
  if (outcome !== "direct" && !(arm === "control" && repeated)) return "suspended"
  const controls = samples.filter((s) => s.arm === "control")
  const trials = samples.filter((s) => s.arm === "trial")
  const cost = (group: Sample[]) => group.reduce((n, s) => n + s.calls, 0)
  if (controls.length !== 2 || trials.length !== 2) return "testing"
  return controls.some((s) => s.outcome === "recovery") && cost(trials) < cost(controls)
    ? "active"
    : "suspended"
}

export function record(db: Database, entry: Enrollment, result: Result) {
  const { key, session, target, arm } = entry
  if (arm === "suspended") return
  const { study, generation } = load(db, key)
  // Do not backfill the next arm with a concurrent or expired assignment.
  if (generation !== entry.generation) return
  if (arm === "observe" && result.outcome !== "recovery") {
    // A normal first try isn't a learning opportunity. A counterexample
    // to the first observed recovery does matter before the second vote.
    if (result.outcome !== "direct" || !study.tip || Bun.deepEquals(study.tip, result.last)) return
  }
  delete study.pending
  study.node = entry.node
  study.stage = update(study, { arm, session, target, ...result })
  if (study.samples.length > 64) study.samples.splice(6, 1)
  db.run("INSERT INTO experience VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET study=excluded.study", [
    key,
    Date.now() + lifetime,
    JSON.stringify(study)
  ])
  db.run(
    "DELETE FROM experience WHERE rowid <= (SELECT rowid FROM experience ORDER BY rowid DESC LIMIT 1 OFFSET 256)"
  )
  return study.stage
}

// Only aggregate observations leave the private ledger. A caller can
// withdraw advice, never enroll, promote, or enter a successful outcome.
export function report(dismiss?: string) {
  const rows = withCache("create", (db) => {
    const entries = db
      .query<
        { id: string; expires: number; study: string },
        []
      >("SELECT id,expires,study FROM experience ORDER BY rowid DESC")
      .all()
    return entries.map(({ id, expires, study: source }) => {
      const study: Study = JSON.parse(source)
      if (id === dismiss) {
        delete study.pending
        study.stage = "suspended"
        db.run("UPDATE experience SET study=? WHERE id=?", [JSON.stringify(study), id])
      }
      const groups = ["observe", "control", "trial", "active"].map((arm) => {
        const rows = study.samples.filter((s) => s.arm === arm)
        return [
          arm,
          {
            sessions: rows.length,
            direct: rows.filter((s) => s.outcome === "direct").length,
            recoveries: rows.filter((s) => s.outcome === "recovery").length,
            unconfirmedRetries: rows.filter((s) => s.outcome === "retry").length,
            calls: rows.reduce((n, s) => n + s.calls, 0)
          }
        ]
      })
      return {
        id,
        node: study.node,
        stage: study.stage,
        pendingSince: study.pending && new Date(study.pending).toISOString(),
        expires: new Date(expires).toISOString(),
        guidance: study.tip && advice(study.tip),
        ...Object.fromEntries(groups)
      }
    })
  })
  if (!rows || (dismiss && !rows.some((r) => r.id === dismiss))) throw Error("Experience unavailable")
  return { experience: rows }
}
