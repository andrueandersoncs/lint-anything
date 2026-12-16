// Only the prompt hook supplies words attributed to a person. The agent
// passes a short reference, never quote text, to the learning helpers.
import type { Database } from "bun:sqlite"
import { claim, hold, withCache } from "./private-cache.ts"
import { sensitive } from "./privacy.ts"

interface Feedback {
  session: string
  id?: string
  agent: string
  at: string
  quote: string | null
}

interface Evidence {
  feedback: Feedback[]
  verifiedBy?: string
}

const hour = 3_600_000

// Omit large pastes, injected context and common credential formats. Never
// rewrite or shorten a message and then present it as the user's words.
function quotable(text: string) {
  if (text.length > 800 || /\x00|```|^# (?:AGENTS\.md instructions|Browser comments)/im.test(text)) return false
  if (/<(?:environment_context|system-reminder|system|developer|tool_result|app-context)\b/i.test(text)) return false
  return !sensitive(text)
}

export function expireFeedback() {
  withCache("write", () => {})
}

export function rememberPrompt(session: string, id: string, prompt: string, path?: string) {
  const agent = path?.includes("/.claude/") ? "Claude Code" : path?.includes("/.codex/") ? "Codex" : "Agent"
  const entry: Feedback = {
    session,
    id: /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id) ? id : undefined,
    agent,
    at: new Date().toISOString(),
    quote: quotable(prompt) ? prompt : null
  }
  return withCache("create", db => hold(db, session, entry, hour))
}

function consume(db: Database, session: string, source: string) {
  if (!/^[a-f0-9]{16}$/.test(session)) return
  const entry = claim<Feedback>(db, session, source)
  if (entry?.session === session) return entry
}

export function rememberSupport(candidate: string, session: string, source: string) {
  withCache("write", db => {
    const entry = consume(db, session, source)
    if (!entry) return
    db.run(`INSERT INTO support VALUES (?, ?, ?, ?)
      ON CONFLICT(candidate, session) DO UPDATE SET expires = excluded.expires,
      entry = CASE WHEN json_extract(entry, '$.quote') IS NULL THEN excluded.entry ELSE entry END`, [
      candidate, session, Date.now() + 30 * 24 * hour, JSON.stringify(entry)
    ])
  })
}

interface ReviewSource {
  source?: string
  session?: string
  candidate?: string
  sessions?: readonly string[]
}

export function rememberReview(rule: string, at: string, { source, session, candidate, sessions = [] }: ReviewSource) {
  if (!candidate && !(session && source)) return
  withCache("write", db => {
    const evidence: Evidence = { feedback: [] }
    if (candidate) {
      const rows = db.query<{ session: string, entry: string }, [string]>(
        "SELECT session, entry FROM support WHERE candidate = ?"
      ).all(candidate)
      for (const row of rows) {
        if (sessions.includes(row.session)) evidence.feedback.push(JSON.parse(row.entry))
      }
      db.run("DELETE FROM support WHERE candidate = ?", [candidate])
    } else if (session && source) {
      const entry = consume(db, session, source)
      if (entry) evidence.feedback.push(entry)
    }
    if (!evidence.feedback.length) return
    // Match the session reported by the reviewing agent to a linked message.
    if (evidence.feedback.some(item => item.session === session)) evidence.verifiedBy = session
    evidence.feedback.sort((a, b) => a.at.localeCompare(b.at))
    db.run("INSERT INTO reviews VALUES (?, ?, ?)", [rule, at, JSON.stringify(evidence)])
  })
}

export function readFeedback(rule: string, at: string): Evidence {
  return withCache("read", db => {
    const row = db.query<{ evidence: string }, [string, string]>(
      "SELECT evidence FROM reviews WHERE rule = ? AND at = ?"
    ).get(rule, at)
    if (row) return JSON.parse(row.evidence) as Evidence
  }) ?? { feedback: [] }
}
