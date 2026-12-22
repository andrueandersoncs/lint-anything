// Checkout-local measurements only. The database never needs the prompt,
// tool arguments, rule prose, transcript path or session ID.
import { Database } from "bun:sqlite"
import { closeSync, lstatSync, mkdirSync, openSync } from "node:fs"
import { hash } from "./activity.ts"

type Stage = "prompt" | "request" | "result" | "stop"

export interface Observation {
  rule: string
  version: string
  session: string
  opportunity: string
  event: string
  stage: Stage
  evidence?: { text?: string; success?: boolean }
  verdict: "inconclusive" | "pass" | "violation"
  // Only completed behavior checks can be inconclusive. A reminder, match
  // or unrelated tool result can arrive without any check taking place.
  evaluated?: boolean
  // True marks a synthetic close of an existing case (e.g. cancellation
  // or retirement). False keeps a case open across an intermediate Stop.
  ended?: boolean
  disclosed: boolean
  delivered?: boolean
  missing?: boolean
  intervened: boolean
  resolves: boolean
}

const file = ".lint-anything/cache/session-impact.sqlite"
const opaque = /^[a-f0-9]{16,64}$/
const valid = (rule: string, version: string) =>
  rule.length <= 180 && /^[\w-]+(?:\/[\w-]+)*$/.test(rule) && opaque.test(version)
const key = (...parts: string[]) => hash(JSON.stringify(parts))

function database(write: boolean) {
  for (const dir of [".lint-anything", ".lint-anything/cache"]) {
    if (write) mkdirSync(dir, { recursive: true, mode: 0o700 })
    const info = lstatSync(dir, { throwIfNoEntry: false })
    if (!info) return
    if (!info.isDirectory()) throw new Error("Unexpected session cache directory")
  }
  const info = lstatSync(file, { throwIfNoEntry: false })
  if (!info) {
    if (!write) return
    try {
      closeSync(openSync(file, "wx", 0o600))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    }
  }
  if (!lstatSync(file).isFile()) throw new Error("Unexpected session cache file")
  return new Database(file, { readonly: !write })
}

function update(record: (db: Database) => void) {
  let db
  try {
    db = database(true)
    if (!db) return
    db.run("PRAGMA busy_timeout = 250")
    db.run(`CREATE TABLE IF NOT EXISTS impact (
      id TEXT PRIMARY KEY, kind TEXT, rule TEXT, version TEXT, day TEXT DEFAULT (date('now')),
      sent INTEGER DEFAULT 0, receipt INTEGER, initial TEXT DEFAULT 'pending',
      breach TEXT, intervention TEXT, correction TEXT
    ) STRICT, WITHOUT ROWID`)
    db.transaction(record).immediate(db)
  } catch {
    // Measurement failures must not block a turn or affect a promotion.
  } finally {
    db?.close()
  }
}

// The first live promotion owns the discovery. Reserve supporting sessions
// under the same keys used for recurrence, even across later rule revisions.
export function sessionLearned(rule: string, version: string, sessions: readonly string[]) {
  if (!valid(rule, version) || !sessions.length) return
  update(db => {
    const add = db.prepare("INSERT OR IGNORE INTO impact(id, kind, rule, version) VALUES (?, ?, ?, ?)")
    if (!add.run(key("learned", rule), "learned", rule, version).changes) return
    for (const session of sessions) add.run(key("feedback", rule, session), "source", rule, version)
  })
}

// Called for a live correction of a verified rule only. A different checkout
// can have the tracked rule and its sources without a local discovery count.
export function sessionRecurrence(rule: string, version: string, session: string) {
  if (!valid(rule, version) || !session) return
  update(db => db.run("INSERT OR IGNORE INTO impact(id,kind,rule,version) VALUES (?, 'repeat', ?, ?)",
    [key("feedback", rule, session), rule, version]))
}

// The first decisive outcome wins, including when a later event contradicts
// it. Until then keep the strongest evidence. Old "uncertain" rows combine
// skips and inconclusive checks. Only a decisive verdict can replace them.
const priority = {
  pending: 0, unevaluated: 1, proposal: 2, inconclusive: 3, missing: 4, uncertain: 5, pass: 6, violation: 6
}

interface Case {
  initial: keyof typeof priority
  breach: string | null
  intervention: string | null
  correction: string | null
}

// Persist only these literal categories. Even a normalized operation can
// contain a private path or branch fingerprint, so never store its text.
function label({ stage, evidence }: Observation) {
  if (stage === "stop") return "response"
  if (stage === "result" && evidence?.success !== true) return "operation"
  const text = evidence?.text ?? ""
  if (/^gh pr create --draft(?: target [a-f0-9]{16})?$/.test(text)) return "draft"
  if (/^gh pr create target [a-f0-9]{16}$/.test(text)) return "ready"
  if (text === "gh pr ready") return "publish"
  if (/^edit file(?: |$)/.test(text)) return "edit"
  if (/^read files?(?: |$)/.test(text)) return "read"
  return "operation"
}

function outcome({ stage, verdict, missing, evaluated, ended }: Observation): Case["initial"] {
  if (missing) return "missing"
  if (stage !== "prompt") {
    if (verdict === "violation") return "violation"
    if (verdict === "pass") return stage === "request" ? "proposal" : "pass"
    if (evaluated) return "inconclusive"
  }
  return (ended ?? stage === "stop") ? "unevaluated" : "pending"
}

// One row per obligation. Passing a proposal does not prove the action ran
// and cannot credit a correction, even on a retry.
export function recordSessions(entries: readonly Observation[]) {
  if (!entries.length) return
  update(db => {
    const create = db.prepare("INSERT OR IGNORE INTO impact(id,kind,rule,version) VALUES (?, 'match', ?, ?)")
    const find = db.query<Case, [string]>("SELECT initial,breach,intervention,correction FROM impact WHERE id=?")
    const save = db.prepare(`UPDATE impact SET sent=max(sent,?), receipt=coalesce(receipt,?),
      initial=?, breach=?, intervention=?, correction=? WHERE id=?`)
    for (const entry of entries) {
      const { rule, version, session, opportunity, event, stage } = entry
      if (!valid(rule, version) || ![session, opportunity, event].every(value => opaque.test(value))) continue
      if (!["prompt", "request", "result", "stop"].includes(stage)) continue
      const id = key("match", rule, version, session, opportunity)
      if (!entry.resolves && !entry.ended) create.run(id, rule, version)
      const row = find.get(id)
      if (!row) continue
      const reference = stage + ":" + label(entry) + ":" + event
      const result = outcome(entry)
      if (entry.resolves) {
        if (result !== "pass" || !row.intervention || row.intervention.endsWith(":" + event)) continue
        row.correction ??= reference
      }
      if (priority[result] > priority[row.initial]) row.initial = result
      if (result === "violation") {
        row.breach ??= reference
        if (entry.intervened) row.intervention ??= reference
      }
      const receipt = entry.disclosed && entry.delivered !== undefined ? Number(entry.delivered) : null
      save.run(Number(entry.disclosed), receipt, row.initial, row.breach, row.intervention, row.correction, id)
    }
  })
}

interface Version {
  rule: string
  version: string
  learned: number
  repeats: number
  applicable: number
  disclosed: number
  receipts: number
  delivered: number
  passed: number
  conclusive: number
  proposals: number
  pending: number
  unevaluated: number
  inconclusive: number
  uncertain: number
  missing: number
  violations: number
  interventions: number
  intercepted: number
  corrected: number
}

interface Sample {
  rule: string
  version: string
  day: string
  breach: string
  intervention: string | null
  correction: string | null
}

function readCounts() {
  let db
  try {
    db = database(false)
    if (!db) return { versions: { total: [], quarter: [], month: [], week: [] }, samples: [] }
    const totals = db.query<Version, [string | null]>(`
      SELECT rule,version,sum(kind='learned') AS learned,sum(kind='repeat') AS repeats,
        sum(kind='match') AS applicable,sum(sent) AS disclosed,count(receipt) AS receipts,
        coalesce(sum(receipt),0) AS delivered,sum(initial='pass') AS passed,
        sum(initial IN ('pass','violation')) AS conclusive,
        sum(initial='proposal') AS proposals,sum(kind='match' AND initial='pending') AS pending,
        sum(initial='unevaluated') AS unevaluated,sum(initial='inconclusive') AS inconclusive,
        sum(initial='uncertain') AS uncertain,
        sum(initial='missing') AS missing,count(breach) AS violations,count(intervention) AS interventions,
        count(*) FILTER (WHERE correction IS NOT NULL AND intervention LIKE 'request:%') AS intercepted,
        count(*) FILTER (WHERE correction IS NOT NULL AND intervention NOT LIKE 'request:%') AS corrected
      FROM impact WHERE kind!='source' AND day >= coalesce(date('now',?),'')
      GROUP BY rule,version ORDER BY rule,version`)
    // Group the whole obligation by its first applicable day, so a retry
    // across midnight always has its original breach in the denominator.
    // Sample all three outcomes separately. A run of successful retries
    // must not hide recent unresolved or unaddressed violations.
    const samples = db.query<Sample, []>(`
      SELECT rule,version,day,breach,intervention,correction FROM (
        SELECT *,row_number() OVER (
          PARTITION BY rule,version,intervention IS NULL,correction IS NULL ORDER BY day DESC,id
        ) AS rank
        FROM impact WHERE breach IS NOT NULL AND day >= date('now','-89 days')
      ) WHERE rank <= 3 ORDER BY day DESC,id`)
    return db.transaction(() => ({
      versions: {
        total: totals.all(null), quarter: totals.all("-89 days"),
        month: totals.all("-29 days"), week: totals.all("-6 days")
      },
      samples: samples.all()
    }))()
  } catch {
    // Do not misreport an unreadable database as a measured zero.
    return null
  } finally {
    db?.close()
  }
}

// Keep today's wording separate from historical measurements. A change to
// a parent condition can change a version even if the instruction is intact.
async function currentInstructions(rows: Version[]) {
  const instructions: Record<string, { version: string; instruction: string; condition?: string }> = {}
  if (!rows.length) return instructions
  // Installed packages ship the same validated rule reader in the replay bundle.
  const source = import.meta.dir + "/../session/rules.ts"
  const { loadRuleGraph }: Pick<typeof import("../session/rules.ts"), "loadRuleGraph"> =
    await import(await Bun.file(source).exists() ? source : import.meta.dir + "/../dist/trace-replay.js")
  const { rules, versions } = await loadRuleGraph()
  const recorded = new Set(rows.map(row => row.rule))
  for (const { id, body, match } of rules) {
    if (!recorded.has(id) || !body) continue
    instructions[id] = {
      version: versions.get(id)!, instruction: body,
      condition: match && match !== "_" ? match : undefined
    }
  }
  return instructions
}

export async function readSessions() {
  const counts = readCounts()
  if (!counts) return null
  // A missing or invalid active rule must not erase previously measured outcomes.
  const instructions = await currentInstructions(counts.versions.total).catch(() => undefined)
  return { ...counts, instructions }
}
