// Only verified counts survive a follow-up in this database.
// Short code samples use the separate per-user cache.
import { Database } from "bun:sqlite"
import { existsSync, lstatSync } from "node:fs"

const file = ".lint-anything/cache/impact.sqlite"
export const hash = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")
export const reference = (rule: string, location: string) => hash(JSON.stringify([rule, location]))

export interface Flag {
  version: string
  key: string
  fingerprint: string
  reference: string
  preview?: string
}

function available() {
  for (const path of [".lint-anything", ".lint-anything/cache", file]) {
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error("Unexpected symlink")
  }
  return existsSync(file)
}

function write<T>(run: (db: Database) => T) {
  const db = new Database(file, { create: true })
  try {
    db.run("PRAGMA busy_timeout = 1500")
    db.run(`CREATE TABLE IF NOT EXISTS pending (
      session TEXT PRIMARY KEY, token TEXT UNIQUE, expires INTEGER, flags TEXT, confirmed TEXT
    ) STRICT`)
    db.run(`CREATE TABLE IF NOT EXISTS fixes (
      rule TEXT, day TEXT, count INTEGER, PRIMARY KEY(rule, day)
    ) STRICT, WITHOUT ROWID`)
    return db.transaction(() => {
      db.run("DELETE FROM pending WHERE expires <= ?", [Date.now()])
      return run(db)
    }).immediate()
  } finally {
    db.close()
  }
}

// A new prompt or ordinary Stop ends any interrupted confirmation, even
// when this turn has no rules or its lint run fails.
export function discardPending(sessionId: unknown) {
  if (!sessionId || typeof sessionId !== "string") return
  try {
    if (available()) write(db => db.run("DELETE FROM pending WHERE session = ?", [hash(sessionId)]))
  } catch {
    // An inaccessible metrics database must not prevent learning or linting.
  }
}

export function begin(session: string, flags: Flag[]) {
  if (!flags.length) return
  available()
  return write(db => {
    db.run("DELETE FROM pending WHERE session = ?", [session])
    const token = crypto.randomUUID()
    db.run("INSERT INTO pending VALUES (?, ?, ?, ?, NULL)", [
      session, hash(token), Date.now() + 30 * 60_000, JSON.stringify(flags)
    ])
    return token
  })
}

// Acknowledgement alone awards no credit. Match the original CLI location,
// then use the stable selector ID to recheck even if the line range changed.
export function confirm(token: string, references: Set<string>) {
  if (!available()) return false
  return write(db => {
    const row = db.query<{ flags: string }, [string]>("SELECT flags FROM pending WHERE token = ?").get(hash(token))
    if (!row) return false
    const flags: Flag[] = JSON.parse(row.flags)
    const keys = flags.filter(f => references.has(f.reference)).map(f => f.key)
    if (!keys.length || keys.length !== references.size) return false
    db.run("UPDATE pending SET confirmed = ? WHERE token = ?", [JSON.stringify(keys), hash(token)])
    return true
  })
}

// Consume the confirmation before running any selectors. Even if two continued
// Stops race or verification fails, the block cannot be credited twice.
export function takeFollowUp(session: string) {
  if (!available()) return
  return write(db => {
    const row = db.query<{ flags: string; confirmed: string | null }, [string]>(
      "DELETE FROM pending WHERE session = ? RETURNING flags, confirmed"
    ).get(session)
    if (!row?.confirmed) return
    const confirmed = new Set<string>(JSON.parse(row.confirmed))
    const flags: Flag[] = JSON.parse(row.flags)
    return flags.filter(f => confirmed.has(f.key))
  })
}

export function credit(rules: string[]) {
  if (!rules.length || !available()) return
  return write(db => {
    const add = db.prepare(`INSERT INTO fixes VALUES (?, date('now'), 1)
      ON CONFLICT(rule, day) DO UPDATE SET count = count + 1`)
    for (const rule of rules) add.run(rule)
    // Keep 90 UTC days of counts. Fold earlier days into one total per rule.
    db.run(`INSERT INTO fixes SELECT rule, '', sum(count) FROM fixes
      WHERE day > '' AND day < date('now', '-89 days') GROUP BY rule
      ON CONFLICT(rule, day) DO UPDATE SET count = count + excluded.count`)
    db.run("DELETE FROM fixes WHERE day > '' AND day < date('now', '-89 days')")
    // Bind the private sample to this particular counter database. A new
    // checkout at the same filesystem path must not inherit the old code.
    db.run("CREATE TABLE IF NOT EXISTS installation (id TEXT PRIMARY KEY) STRICT")
    const current = db.query<{ id: string }, []>("SELECT id FROM installation").get()
    if (current) return current.id
    const id = crypto.randomUUID()
    db.run("INSERT INTO installation VALUES (?)", [id])
    return id
  })
}

export function sampleOwner(rule: string) {
  if (!available()) return
  const db = new Database(file, { readonly: true })
  try {
    return db.query<{ id: string }, [string]>(`SELECT id FROM installation
      WHERE EXISTS (SELECT 1 FROM fixes WHERE rule = ? AND day >= date('now', '-89 days') AND count > 0)`).get(rule)?.id
  } catch {
    // Earlier counters have no installation identifier or samples.
    return
  } finally {
    db.close()
  }
}

export interface Totals {
  rule: string
  total: number
  week: number
  month: number
  quarter: number
}

export function readImpact(): { fixes: Totals[]; daily: { day: string; count: number }[] } {
  if (!available()) return { fixes: [], daily: [] }
  const db = new Database(file, { readonly: true })
  try {
    return db.transaction(() => ({
      fixes: db.query<Totals, []>(`SELECT rule, sum(count) AS total,
        sum(iif(day >= date('now', '-6 days'), count, 0)) AS week,
        sum(iif(day >= date('now', '-29 days'), count, 0)) AS month,
        sum(iif(day >= date('now', '-89 days'), count, 0)) AS quarter
        FROM fixes GROUP BY rule`).all(),
      daily: db.query<{ day: string; count: number }, []>(
        "SELECT day, sum(count) AS count FROM fixes WHERE day >= date('now', '-89 days') GROUP BY day"
      ).all()
    }))()
  } finally {
    db.close()
  }
}
