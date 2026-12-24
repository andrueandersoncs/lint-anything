import { Database } from "bun:sqlite"
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"
import { closeSync, lstatSync, mkdirSync, openSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

const directory = join(homedir(), ".cache", "lint-anything", "feedback")
const checkout = new Bun.CryptoHasher("sha256").update(process.cwd()).digest("hex")
const file = join(directory, checkout + ".sqlite")

// Keep personal feedback outside the repository, including while a draft
// is pending. An inaccessible cache must never affect a review or a hook.
export function withCache<T>(mode: "create" | "write" | "read", run: (db: Database) => T) {
  try {
    if (mode === "create") mkdirSync(directory, { recursive: true, mode: 0o700 })
    const dir = lstatSync(directory)
    if (!dir.isDirectory() || (dir.mode & 0o077) || (process.getuid && dir.uid !== process.getuid())) return
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (stat ? !stat.isFile() : mode !== "create") return
    if (!stat) closeSync(openSync(file, "wx", 0o600))
    const db = new Database(file, mode === "read" ? { readonly: true } : { create: true })
    try {
      db.run("PRAGMA busy_timeout = 250")
      if (mode === "read") return run(db)
      db.run("PRAGMA secure_delete = ON")
      db.run("CREATE TABLE IF NOT EXISTS live (id TEXT PRIMARY KEY, revision INTEGER, expires INTEGER, state TEXT)")
      db.run("CREATE TABLE IF NOT EXISTS prompts (ref TEXT PRIMARY KEY, expires INTEGER, entry BLOB)")
      db.run(`CREATE TABLE IF NOT EXISTS support (candidate TEXT, session TEXT, expires INTEGER,
        entry TEXT, PRIMARY KEY(candidate, session))`)
      db.run("CREATE TABLE IF NOT EXISTS reviews (rule TEXT, at TEXT, evidence TEXT, PRIMARY KEY(rule, at))")
      db.run("CREATE TABLE IF NOT EXISTS samples (id INTEGER PRIMARY KEY, rule TEXT, day TEXT, entry TEXT)")
      db.run("CREATE INDEX IF NOT EXISTS by_rule ON samples(rule, id)")
      return db.transaction(() => {
        db.run("DELETE FROM live WHERE expires <= ?", [Date.now()])
        // Honor the retention deadline on pre-migration private comparisons.
        if (db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='experience'").get())
          db.run("DELETE FROM experience WHERE expires <= ?", [Date.now()])
        db.run("DELETE FROM prompts WHERE expires <= ?", [Date.now()])
        db.run("DELETE FROM support WHERE expires <= ?", [Date.now()])
        db.run("DELETE FROM samples WHERE day < date('now', '-89 days')")
        return run(db)
      }).immediate()
    } finally {
      db.close()
    }
  } catch {
    return
  }
}

// Encryption keys travel with the matching hook reference, separately from
// the temporary record. Only the matching session or check can claim it.
function reference(session: string, source: string) {
  return new Bun.CryptoHasher("sha256").update(session + ":" + source).digest("hex")
}

export function hold(db: Database, scope: string, entry: unknown, ttl: number,
  index?: {group:string; id:string; expiresAt?:number}) {
  const key = randomBytes(16)
  const token = key.toString("hex")
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-128-gcm", key, iv)
  const sealed = Buffer.concat([iv, cipher.update(JSON.stringify(entry)), cipher.final(), cipher.getAuthTag()])
  // A child reference inherits the original absolute deadline, including
  // the time spent checking and sealing its evidence.
  const ref = reference(scope, token), expires = index?.expiresAt ?? Date.now() + ttl
  db.run("INSERT INTO prompts VALUES (?, ?, ?)", [ref, expires, sealed])
  // Allow a hook to find outstanding references by opaque owner IDs.
  // Only the holder of the original token can open or consume the entry.
  if (index) db.run("INSERT INTO support VALUES (?,?,?,?)", [index.group, ref, expires, index.id])
  return token
}

export function outstanding(db:Database, group:string) {
  return new Set(db.query<{id:string}, [string,number]>(
    "SELECT s.entry AS id FROM support s JOIN prompts p ON s.session=p.ref WHERE s.candidate=? AND p.expires>?"
  ).all(group,Date.now()).map(row=>row.id))
}

function held<T>(db: Database, scope: string, source: string, consume: boolean): T | undefined {
  if (!/^[a-f0-9]{32}$/.test(source)) return
  const query = consume
    ? "DELETE FROM prompts WHERE ref = ? AND expires > ? RETURNING entry"
    : "SELECT entry FROM prompts WHERE ref = ? AND expires > ?"
  const row = db.query<{ entry: Uint8Array }, [string, number]>(query).get(reference(scope, source), Date.now())
  if (!row) return
  const sealed = row.entry
  const cipher = createDecipheriv("aes-128-gcm", Buffer.from(source, "hex"), sealed.subarray(0, 12))
  cipher.setAuthTag(sealed.subarray(-16))
  const plain = Buffer.concat([cipher.update(sealed.subarray(12, -16)), cipher.final()])
  return JSON.parse(plain.toString())
}

// Scope validation may depend on a remote provider. Keep the source available
// until validation succeeds, then claim it in the transaction that records it.
export function peek<T>(db: Database, scope: string, source: string) {
  return held<T>(db, scope, source, false)
}

export function claim<T>(db: Database, scope: string, source: string) {
  return held<T>(db, scope, source, true)
}
