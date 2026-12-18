// One private journal per checkout. Separate from live hook state, project
// metrics and answer caches. Neither the CLI nor the library opens this file.
import { Database } from "bun:sqlite"
import { closeSync, lstatSync, mkdirSync, openSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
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
    db.run("DELETE FROM events WHERE at <= ?", [cutoff(config(db).days)])
    return run(db)
  }).immediate()
}

export function recording() {
  try {
    return access("read", db => {
      const c = config(db)
      return c.enabled ? c.epoch : undefined
    })
  } catch { return }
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
    db.run(`DELETE FROM events WHERE id IN (
      SELECT id FROM (SELECT id, sum(bytes) OVER (ORDER BY at DESC,rowid DESC) AS used,
      row_number() OVER (ORDER BY at DESC,rowid DESC) AS n FROM events) WHERE used>? OR n>2000)`, [limit])
  })
}

export function readTraces(session: string) {
  return access("read", db => db.query<{body: string}, [string, number]>(
    "SELECT body FROM events WHERE session=? AND at>? ORDER BY at,rowid"
  ).all(session, cutoff(config(db).days)).map(r => JSON.parse(r.body) as TraceEvent)) ?? []
}

function index(db?: Database) {
  const { enabled, days } = db ? config(db) : { enabled: 0, days: 7 }
  const rows = db?.query<{summary:string;bytes:number}, [number]>(
    "SELECT summary,bytes FROM events WHERE at>? ORDER BY at,rowid"
  ).all(cutoff(days)) ?? []
  const annotations = db?.query<{body:string}, [number]>(
    "SELECT labels.body FROM labels JOIN events ON labels.event=events.id WHERE events.at>? ORDER BY labels.rowid"
  ).all(cutoff(days)) ?? []
  return { enabled: !!enabled, days, limit, bytes: rows.reduce((n,r) => n+r.bytes,0),
    events: rows.map(r => JSON.parse(r.summary) as TraceSummary),
    annotations: annotations.map(r => JSON.parse(r.body) as Annotation) }
}
export function traceIndex() {
  return access("write", index) ?? index()
}

export class InvalidTraceAction extends Error {}
const tags = new Set(["irrelevant","duplicate","mistimed","missing","incorrect","useful","trivial","unrelated","overlap"])
export function changeTrace(input: Record<string,unknown>) {
  const { action, enabled, days, key, id, rule, family, question, tag, note = "" } = input
  const capture = action === "capture"
  if (capture && (typeof enabled !== "boolean" || typeof days !== "number" ||
    !Number.isInteger(days) || days < 1 || days > 30)) throw new InvalidTraceAction("Choose 1 to 30 days.")
  return access(capture ? "create" : "write", db => {
    if (capture) {
      db.run("UPDATE settings SET enabled=?,days=?,epoch=?", [Number(enabled), Number(days), crypto.randomUUID()])
      db.run("DELETE FROM events WHERE at<=?", [cutoff(Number(days))])
    } else if (action === "clear") {
      db.run("UPDATE settings SET epoch=?", [crypto.randomUUID()])
      db.run("DELETE FROM events")
    } else if (action === "annotate") {
      if (typeof id !== "string" || typeof note !== "string" || note.length>1000 ||
        typeof tag !== "string" || !tags.has(tag) ||
        family !== undefined && family !== "session" && family !== "artifact" ||
        rule !== undefined && (typeof rule !== "string" || rule.length>180) ||
        question !== undefined && (typeof question !== "string" || !/^[1-9]\d{0,5}\.[1-9]\d{0,5}$/.test(question)) ||
        !db.query("SELECT 1 FROM events WHERE id=?").get(id))
        throw new InvalidTraceAction("Check the selected event and annotation.")
      const label = { key: crypto.randomUUID(), at: Date.now(), id, rule, family, question, tag, note }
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
