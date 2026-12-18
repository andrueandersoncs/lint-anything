import { existsSync } from "node:fs"
import { mkdir, rename, rm } from "node:fs/promises"
import { Schema } from "effect"
import { rememberSupport } from "../timeline/feedback.ts"
import { eventFields, trace } from "../timeline/trace.ts"

const directory = ".lint-anything/candidates"
const slug = Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,79}$/))
const summary = Schema.NonEmptyString.check(Schema.isMaxLength(500), Schema.isPattern(/^[^\r\n]+$/))
const Evidence = Schema.Struct({
  id: slug,
  session: Schema.String.check(Schema.isPattern(/^[a-f0-9]{16}$/)),
  source: Schema.optional(Schema.String),
  principle: summary,
  scope: summary,
  rationale: summary,
  example: summary,
  conflict: Schema.Boolean
})
const Metadata = Schema.Struct({
  status: Schema.Literals(["pending", "conflicted", "dismissed", "expired", "promoted"]),
  sessions: Schema.Array(Evidence.fields.session),
  lastSupported: Schema.String,
  expires: Schema.String
})
type Candidate = typeof Metadata.Type & { body: string }

export const candidateFile = (id: string) => directory + "/" + Schema.decodeUnknownSync(slug)(id) + ".md"
const today = () => new Date().toISOString().slice(0, 10)
export function inactive(c: Candidate) {
  return c.expires <= today() || (c.status !== "pending" && c.status !== "conflicted")
}

export async function readCandidate(id: string): Promise<Candidate | undefined> {
  const file = Bun.file(candidateFile(id))
  if (!(await file.exists())) return
  const match = /^---\r?\n(.*?)\r?\n---\r?\n(.*)$/s.exec(await file.text())
  if (!match) throw new Error("invalid candidate " + id)
  return { ...Schema.decodeUnknownSync(Metadata)(Bun.YAML.parse(match[1]!)), body: match[2]! }
}

// Prompt detection uses only the principle. Keep session IDs and evidence out of it.
// Each proposal adds two detector questions, so bound the set per prompt.
export async function candidateSummaries() {
  const summaries: Record<string, string> = {}
  if (!existsSync(directory)) return summaries
  for await (const file of new Bun.Glob("*.md").scan(directory)) {
    const id = file.slice(0, -3)
    const c = await readCandidate(id).catch(() => undefined)
    if (!c || inactive(c)) continue
    const principle = /^# ([^\r\n]+)/.exec(c.body)?.[1]?.trim()
    if (!principle) continue
    summaries[id] = principle.slice(0, 500)
    if (Object.keys(summaries).length === 16) break
  }
  return summaries
}

export async function saveCandidate(id: string, { body, ...metadata }: Candidate) {
  const file = candidateFile(id)
  const temp = file + "." + crypto.randomUUID()
  await Bun.write(temp, `---\n${Bun.YAML.stringify(metadata, null, 2).trim()}\n---\n${body}`)
  await rename(temp, file)
}

// Read only the rationale and scope in generated support entries. Don't include
// dates, session tokens, example paths or free-form notes in the scope check.
export function supportingFeedback(candidate: Candidate) {
  const feedback = new Set<string>()
  const missing = new Set(candidate.sessions)
  for (const line of candidate.body.split("\n")) {
    const entry = /^- \d{4}-\d{2}-\d{2} · Support · ([a-f0-9]{16}) · .+ — (.+ \(.+\))$/.exec(line)
    if (!entry || !candidate.sessions.includes(entry[1]!)) continue
    missing.delete(entry[1]!)
    feedback.add(entry[2]!)
  }
  if (missing.size) throw new Error("Missing scope or rationale for a supporting session")
  return [...feedback]
}

export async function expireCandidates() {
  if (!existsSync(directory)) return
  for await (const file of new Bun.Glob("*.md").scan(directory)) {
    const id = file.slice(0, -3)
    const c = await readCandidate(id).catch(() => undefined)
    if (!c || (c.status !== "pending" && c.status !== "conflicted")) continue
    if (c.expires <= today()) {
      await saveCandidate(id, { ...c, status: "expired" })
      trace("lifecycle", { family: "artifact", rule: id, action: "expired" })
    }
  }
}

export async function record() {
  const e = Schema.decodeUnknownSync(Evidence)(await Bun.stdin.json(), { onExcessProperty: "error" })
  eventFields({ family:"artifact", title: "Artifact evidence · " + e.id })
  trace("lifecycle", { family: "artifact", rule: e.id, action: "record" })
  await mkdir(directory, { recursive: true })
  const lock = candidateFile(e.id) + ".lock"
  await mkdir(lock)
  try {
    const old = await readCandidate(e.id)
    if (old && inactive(old)) throw new Error("Candidate closed. Do not reopen it automatically.")
    if (e.conflict && !old) throw new Error("A conflict requires an existing candidate")
    const sessions = new Set(old?.sessions)
    if (!e.conflict) sessions.add(e.session)
    const status = e.conflict || old?.status === "conflicted" ? "conflicted" : "pending"
    const entry = `- ${today()} · ${e.conflict ? "Conflict" : "Support"} · ${e.session} · ${e.example} — ${e.conflict ? e.principle + ". " : ""}${e.rationale} (${e.scope})`
    const count = `Inactive · ${sessions.size} supporting session${sessions.size === 1 ? "" : "s"}. Scope unresolved until verified.`
    // Preserve any human annotations alongside the evidence.
    let body = old ? old.body.replace(/^Inactive · .*$/m, count) : `# ${e.principle}\n\n${count}\n\n`
    const duplicate = body.split("\n").includes(entry)
    if (!duplicate) body = body.trimEnd() + (old ? "\n" : "\n\n") + entry + "\n"
    await saveCandidate(e.id, {
      status,
      sessions: [...sessions],
      body,
      lastSupported: e.conflict ? old!.lastSupported : today(),
      expires: e.conflict ? old!.expires : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    })
    trace("lifecycle", { family: "artifact", rule: e.id,
      action: duplicate ? "duplicate" : e.conflict ? "conflict" : "support",
      status, support: sessions.size, newSupportingSession: !e.conflict && !old?.sessions.includes(e.session),
      principle: e.principle, rationale: e.rationale, scope: e.scope, example: e.example, evidence: e.session })
    if (!e.conflict && e.source) rememberSupport(e.id, e.session, e.source)
    console.log(candidateFile(e.id), status, sessions.size, "supporting session(s)")
    if (sessions.size >= 2 && status === "pending")
      console.log("Verify the narrowest shared rule now against every supporting example. Written guidance is optional.")
  } finally {
    await rm(lock, { recursive: true })
  }
}
