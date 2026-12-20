// One private journal per checkout. Separate from live hook state, project
// metrics and answer caches. Neither the CLI nor the library opens this file.
import { Database } from "bun:sqlite"
import { closeSync, lstatSync, mkdirSync, openSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { installedHooks, modelHealth } from "./trace-health.ts"
import type { Annotation as Selection } from "../session/types.ts"
import type { ModelTrace } from "../src/model-trace.ts"
import type { Annotation, TraceEvent, TraceSummary } from "./trace-types.ts"

const dir = join(homedir(), ".cache/lint-anything/traces")
// A new checkout at a reused path must never inherit capture consent.
function location() {
  const identity = [".",".git"].map(path => {
    const stat = lstatSync(path, { throwIfNoEntry:false, bigint:true })
    return stat ? [stat.dev,stat.ino,stat.birthtimeNs].join(":") : "-"
  })
  const key = JSON.stringify([process.cwd(),...identity])
  return join(dir, new Bun.CryptoHasher("sha256").update(key).digest("hex") + ".sqlite")
}
const limit = 64 * 1024 * 1024
const day = 86_400_000
type Config = { enabled: number; days: number; epoch: string }
const config = (db: Database) => db.query<Config, []>("SELECT enabled,days,epoch FROM settings").get()!
const cutoff = (days: number) => Date.now() - days * day

function access<T>(mode: "create" | "read" | "write", run: (db: Database) => T): T | undefined {
  if (mode === "create") mkdirSync(dir, { recursive: true, mode: 0o700 })
  const stat = lstatSync(dir, { throwIfNoEntry: false })
  if (!stat) return
  if (!stat.isDirectory() || (stat.mode & 0o077) || (process.getuid && stat.uid !== process.getuid()))
    throw Error("Private directory unavailable")
  const file = location()
  const entry = lstatSync(file, { throwIfNoEntry: false })
  if (!entry) {
    if (mode !== "create") return
    closeSync(openSync(file, "wx", 0o600))
  } else if (!entry.isFile() || entry.nlink !== 1 || (entry.mode & 0o077) ||
    (process.getuid && entry.uid !== process.getuid())) throw Error("Invalid trace file")
  using db = new Database(file, { readonly: mode === "read" })
  db.run("PRAGMA busy_timeout=100")
  if (mode === "read") return db.transaction(() => run(db))()
  db.run("PRAGMA secure_delete=ON")
  db.run("PRAGMA foreign_keys=ON")
  return db.transaction(() => {
    if (mode === "create") {
      db.run("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, enabled INTEGER, days INTEGER, epoch TEXT)")
      db.run("INSERT OR IGNORE INTO settings VALUES(1,0,7,?)", [crypto.randomUUID()])
      db.run("CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, session TEXT, at INTEGER, summary TEXT, body TEXT, bytes INTEGER)")
      db.run("CREATE INDEX IF NOT EXISTS by_time ON events(at)")
      db.run("CREATE INDEX IF NOT EXISTS by_session ON events(session,at)")
      db.run("CREATE TABLE IF NOT EXISTS labels (key TEXT PRIMARY KEY, event TEXT REFERENCES events(id) ON DELETE CASCADE, body TEXT)")
      db.run("CREATE INDEX IF NOT EXISTS by_event ON labels(event)")
    }
    // Separate intake and completion transactions expose interrupted hooks
    // and failed writes even when no detailed trace makes it to the journal.
    db.run("CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, at INTEGER, host TEXT, channel TEXT, status TEXT)")
    db.run("CREATE INDEX IF NOT EXISTS receipt_time ON receipts(at)")
    db.run("CREATE TABLE IF NOT EXISTS changes (at INTEGER, enabled INTEGER)")
    prune(db, config(db).days)
    return run(db)
  }).immediate()
}

function prune(db: Database, days: number) {
  const at = cutoff(days)
  db.run("DELETE FROM events WHERE at<=?", [at])
  db.run("DELETE FROM receipts WHERE at<=?", [at])
  db.run("DELETE FROM changes WHERE at<=?", [at])
}

export function recording() {
  try {
    return access("read", db => {
      const c = config(db)
      return c.enabled ? c.epoch : undefined
    })
  } catch { return }
}

// Use a random local id only. Rejected inputs must not leave paths, session
// identifiers, raw event names or message contents in the receipt.
export function beginTrace(host: TraceSummary["host"], channel: string) {
  const epoch = recording()
  if (!epoch) return null
  const id = crypto.randomUUID()
  try {
    access("write", db => {
      if (config(db).epoch !== epoch) return
      db.run("INSERT INTO receipts VALUES(?,?,?,?,'pending')", [id, Date.now(), host, channel])
      db.run("DELETE FROM receipts WHERE rowid <= (SELECT rowid FROM receipts ORDER BY rowid DESC LIMIT 1 OFFSET 4000)")
    })
  } catch { /* Try to save the event even if its receipt could not be written. */ }
  return { id, epoch }
}

export function discardTrace(ticket: ReturnType<typeof beginTrace>,
  reason: "Invalid input" | "Excluded by adapter" | "Wrong channel" | "Write failed") {
  if (!ticket) return
  try {
    access("write", db => {
      if (config(db).epoch === ticket.epoch)
        db.run("UPDATE receipts SET status=? WHERE id=? AND status='pending'", [reason, ticket.id])
    })
  } catch { /* A pending receipt still records the attempted delivery. */ }
}

export function storeTrace(summary: TraceSummary, body: string, epoch: string) {
  const brief = JSON.stringify(summary)
  const bytes = Buffer.byteLength(body) + Buffer.byteLength(brief)
  // Serialize outside the transaction. A clear or pause also invalidates
  // work that started while the previous capture was active.
  access("write", db => {
    const c = config(db)
    if (!c.enabled || c.epoch !== epoch || summary.at <= cutoff(c.days)) return
    db.run("INSERT INTO events VALUES(?,?,?,?,?,?)", [summary.id, summary.session, summary.at, brief, body, bytes])
    db.run("UPDATE receipts SET status='saved' WHERE id=?", [summary.id])
    db.run(`DELETE FROM events WHERE id IN (
      SELECT id FROM (SELECT id, sum(bytes) OVER (ORDER BY at DESC,rowid DESC) AS used,
      row_number() OVER (ORDER BY at DESC,rowid DESC) AS n FROM events) WHERE used>? OR n>2000)`, [limit])
  })
}

// Search only visible transcript fields. SQLite extracts them without
// loading entire model batches and prefixes into the dashboard.
export function searchTraces(query: string): string[] {
  const term = query.trim().toLowerCase()
  if (!term) return []
  return access("read", db => {
    const rows = db.query<{id: string; fields: string; selections: string | null}, [number]>(`
      SELECT id, json_extract(body,'$.title','$.event.text','$.event.tool',
        '$.reply.guidance','$.reply.warning','$.reply.block') AS fields,
        json_extract(body,'$.event.annotations') AS selections
        FROM events WHERE at>? ORDER BY at,rowid`).all(cutoff(config(db).days))
    return rows.filter(row => (JSON.parse(row.fields) as (string|null)[]).some(
      value => value?.toLowerCase().includes(term)) || row.selections &&
      (JSON.parse(row.selections) as Selection[]).some(
        a => a.assistantSelection.toLowerCase().includes(term))).map(row => row.id)
  }) ?? []
}

export function readTraces(session: string) {
  return access("read", db => db.query<{body: string}, [string, number]>(
    "SELECT body FROM events WHERE session=? AND at>? ORDER BY at,rowid"
  ).all(session, cutoff(config(db).days)).map(r => {
    const event = JSON.parse(r.body) as TraceEvent
    return withHealth(event, () => event)
  })) ?? []
}

// Reconcile old recordings that only checked batch status. New summaries
// include the retry count even when it is zero and need no detail read.
function withHealth<T extends TraceSummary>(event: T, read: () => TraceEvent) {
  if (event.questions && event.modelRetries === undefined) {
    for (const step of read().steps) if (step.kind === "model")
      modelHealth(event, step as unknown as ModelTrace)
  }
  return event
}

function index(db?: Database) {
  const { enabled, days } = db ? config(db) : { enabled: 0, days: 7 }
  const rows = db?.query<{summary:string;bytes:number}, [number]>(
    "SELECT summary,bytes FROM events WHERE at>? ORDER BY at,rowid"
  ).all(cutoff(days)) ?? []
  const annotations = db?.query<{body:string}, [number]>(
    "SELECT labels.body FROM labels JOIN events ON labels.event=events.id WHERE events.at>? ORDER BY labels.rowid"
  ).all(cutoff(days)) ?? []
  const receipts = db?.query<{id:string;host:string;channel:string;at:number;status:string}, []>(`
    SELECT r.id,r.host,r.channel,r.at,
      CASE WHEN r.status='saved' AND e.id IS NULL THEN 'Evicted' ELSE r.status END AS status
    FROM receipts r LEFT JOIN events e ON e.id=r.id ORDER BY r.rowid`).all() ?? []
  const changes = db?.query<{at:number;enabled:number},[]>("SELECT at,enabled FROM changes ORDER BY rowid DESC").all() ?? []
  return { enabled: !!enabled, days, limit, bytes: rows.reduce((n,r) => n+r.bytes,0),
    health: { installations: installedHooks(), receipts, changes },
    events: rows.map(r => {
      const event = JSON.parse(r.summary) as TraceSummary
      return withHealth(event, () => JSON.parse(db!.query<{body:string},[string]>(
        "SELECT body FROM events WHERE id=?").get(event.id)!.body) as TraceEvent)
    }),
    annotations: annotations.map(r => JSON.parse(r.body) as Annotation) }
}
export function traceIndex() {
  return access("write", index) ?? index()
}

export class InvalidTraceAction extends Error {}
const tags = new Set(["unrated","irrelevant","duplicate","mistimed","missing","incorrect","useful","trivial","unrelated","overlap"])
export function changeTrace(input: Record<string,unknown>) {
  const { action, enabled, days, key, id, rule, family, question, tag, expected, intervention, note = "" } = input
  const capture = action === "capture"
  if (capture && (typeof enabled !== "boolean" || typeof days !== "number" ||
    !Number.isInteger(days) || days < 1 || days > 30)) throw new InvalidTraceAction("Choose 1 to 30 days.")
  return access(capture ? "create" : "write", db => {
    if (capture) {
      db.run("UPDATE settings SET enabled=?,days=?,epoch=?", [Number(enabled), Number(days), crypto.randomUUID()])
      db.run("UPDATE receipts SET status='Capture changed' WHERE status='pending'")
      db.run("INSERT INTO changes VALUES(?,?)", [Date.now(), Number(enabled)])
      db.run("DELETE FROM changes WHERE rowid <= (SELECT rowid FROM changes ORDER BY rowid DESC LIMIT 1 OFFSET 128)")
      prune(db, Number(days))
    } else if (action === "clear") {
      db.run("UPDATE settings SET epoch=?", [crypto.randomUUID()])
      db.run("DELETE FROM events")
      db.run("DELETE FROM receipts")
      db.run("DELETE FROM changes")
    } else if (action === "annotate") {
      const row = typeof id === "string" && db.query<{summary:string},[string]>("SELECT summary FROM events WHERE id=?").get(id)
      if (!row || typeof note !== "string" || note.length>1000 ||
        typeof tag !== "string" || !tags.has(tag) ||
        family !== undefined && family !== "session" && family !== "artifact" ||
        rule !== undefined && (typeof rule !== "string" || rule.length>180) ||
        question !== undefined && (typeof question !== "string" || !/^[1-9]\d{0,5}\.[1-9]\d{0,5}$/.test(question)) ||
        expected !== undefined && (!rule || question !== undefined || typeof expected !== "string" ||
          !["pass", "violation", "inapplicable", "inconclusive"].includes(expected)))
        throw new InvalidTraceAction("Check the selected event and annotation.")
      if (intervention !== undefined) {
        const event = JSON.parse(row.summary) as TraceSummary
        const blocked = family === "artifact" ? event.artifactInterventions : event.interventions
        if (!event.blocked || !family || !rule || question || !blocked?.includes(rule) ||
          intervention !== "correct" && intervention !== "incorrect")
          throw new InvalidTraceAction("Select an intervention on the rule that blocked this event.")
      }
      const label = { key: crypto.randomUUID(), at: Date.now(), id, rule, family, question, tag, expected, intervention, note }
      const body = JSON.stringify(label)
      const size = Buffer.byteLength(body)
      const used = db.query<{n:number},[]>("SELECT sum(bytes) AS n FROM events").get()!.n
      if (used + size > limit) throw new InvalidTraceAction("Journal full. Remove an annotation or reduce retention.")
      db.run("INSERT INTO labels VALUES(?,?,?)", [label.key,id,body])
      db.run("UPDATE events SET bytes=bytes+? WHERE id=?", [size,id])
    } else if (action === "remove" && typeof key === "string") {
      const row = db.query<{event:string;body:string},[string]>(
        "DELETE FROM labels WHERE key=? RETURNING event,body").get(key)
      if (row) db.run("UPDATE events SET bytes=bytes-? WHERE id=?", [Buffer.byteLength(row.body),row.event])
    } else throw new InvalidTraceAction("Unknown trace action.")
    return index(db)
  }) ?? (action === "clear" ? index() : undefined)
}

// Scan only the retained events visible when Diagnostics opened. Stream
// bodies one at a time and return counts and inspector links, never payloads.
export function readTraceWindow<T>(ids: string[], summarize: (events: Iterable<TraceEvent>) => T) {
  const remaining = new Set(ids)
  return access("read", db => {
    const rows = db.query<{id:string; body:string},[number]>(
      "SELECT id,body FROM events WHERE at>? ORDER BY at,rowid").iterate(cutoff(config(db).days))
    function* events() {
      for (const row of rows) if (remaining.delete(row.id)) yield JSON.parse(row.body) as TraceEvent
    }
    const report = summarize(events())
    return remaining.size ? undefined : report
  })
}
