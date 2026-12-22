import { lstat } from "node:fs/promises"

export interface Lesson {
  rule: string
  active: boolean
  summary: string
  discoveredAt: string | null
}

export interface Review {
  at: string
  automatic: boolean
  correction: string
  candidate?: string
}

const root = ".lint-anything"

// Both readers select from the same local files. Never interpolate a rule
// supplied by the browser into a path or glob.
async function listFiles() {
  if (!(await lstat(root).catch(() => undefined))?.isDirectory()) return []
  const files = new Bun.Glob("{rules,history}/**/*.md").scan({ cwd: root, dot: true, followSymlinks: false })
  return (await Array.fromAsync(files)).sort()
}

async function markdown(path: string) {
  const file = Bun.file(root + "/" + path)
  if (file.size > 4 * 1024 * 1024) return ""
  return (await file.text().catch(() => "")).replaceAll("\r\n", "\n")
}

// Read only the prose below the selector and criteria. Prefer the heading
// or first sentence following the standard learning instructions.
function summarize(source: string) {
  const body = /^---\n.*?\n---\n(.*)$/s.exec(source)?.[1]?.trim()
  if (!body) return ""
  const prose = body
    .replace(/^Each question shows one source file\..*?Compliant code elsewhere does not excuse a violation\.\s*/s, "")
    .split(/^Rule:\s*/im, 2).at(-1)!
    .replace(/^#+\s+/, "")
  const first = prose.split(/\n\s*\n|(?<=[.!?])\s/, 1)[0]!.replace(/\s+/g, " ").trim()
  return first.length > 160 ? first.slice(0, 159) + "…" : first
}

// A failed, rolled-back or incomplete review contributes no activation.
// A successful review without evidence of discovery has an unknown origin.
function activation(rule: string, source: string) {
  const heading = `# Review of ${rule}\n\n`
  const draft = "\n\nDraft in `.lint-anything/drafts/" + rule + "`\n"
  const end = source.indexOf(draft)
  if (!source.startsWith(heading) || end < heading.length || end - heading.length > 500) return
  const correction = source.slice(heading.length, end).trim()
  if (!correction) return

  // Ignore embedded rule text, including headings or verdicts in examples.
  const report = source.slice(end + draft.length).replace(/^~~~~\n.*?^~~~~$/gms, "").trimEnd()
  const success = "\n\nVerified and activated " + rule
  if (!report.endsWith(success) || /^~~~~$|^Failed draft\. Active policies retained: /m.test(report)) return
  if (/^## Original /m.test(report)) return "previous"
  const candidate = /^Candidate rule ([a-z0-9][a-z0-9-]{0,79}) · .+$/m.exec(report)?.[1]
  const automatic = candidate !== undefined || report.endsWith("\n\nOrigin · automatic" + success)
  return { automatic, correction, candidate }
}

// Files are sorted by the helper's ISO timestamps. Once a name has a
// successful review, later revisions cannot become its discovery.
async function* activations(files: string[], only?: string) {
  const reviewed = new Set<string>()
  for (const path of files) {
    if (!path.startsWith("history/")) continue
    const rule = path.slice("history/".length, path.lastIndexOf("/"))
    if (!rule || (only !== undefined && rule !== only) || reviewed.has(rule)) continue
    const stamp = /\/(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d\.\d{3}Z)\.md$/.exec(path)
    if (!stamp) continue
    const at = `${stamp[1]}:${stamp[2]}:${stamp[3]}`
    if (!Number.isFinite(Date.parse(at)) || new Date(at).toISOString() !== at) continue
    const entry = activation(rule, await markdown(path))
    if (!entry) continue
    reviewed.add(rule)
    if (entry !== "previous") yield { rule, at, ...entry }
  }
}

export async function readLessons(): Promise<Lesson[]> {
  const files = await listFiles()
  const lessons = new Map<string, Lesson>()
  for await (const { rule, automatic, at } of activations(files)) {
    if (automatic) lessons.set(rule, { rule, active: false, summary: "", discoveredAt: at })
  }
  for (const path of files) {
    if (!path.startsWith("rules/")) continue
    const rule = path.slice("rules/".length, -3)
    const summary = summarize(await markdown(path))
    if (!rule || !summary) continue
    lessons.set(rule, { rule, active: true, summary, discoveredAt: lessons.get(rule)?.discoveredAt ?? null })
  }
  return [...lessons.values()].sort((a, b) => a.rule.localeCompare(b.rule))
}

export async function readReview(rule: string): Promise<Review | undefined> {
  if (typeof rule !== "string" || !/^[\w-]+(?:\/[\w-]+)*$/.test(rule)) return
  for await (const { at, automatic, correction, candidate } of activations(await listFiles(), rule)) {
    return { at, automatic, correction, candidate }
  }
}

// Older promotions preserve support dates and session tokens. The summaries
// beside them were written by agents and cannot stand in for human quotes.
export async function readSupport(rule: string, candidate: string): Promise<{ session: string; at: string }[]> {
  if (typeof rule !== "string" || !/^[\w-]+(?:\/[\w-]+)*$/.test(rule)) return []
  if (typeof candidate !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(candidate)) return []
  try {
    const path = `candidates/${candidate}.md`
    if (!(await lstat(root)).isDirectory() || !(await lstat(root + "/candidates")).isDirectory() ||
        !(await lstat(root + "/" + path)).isFile()) return []
    const match = /^---\n(.*?)\n---\n(.*)$/s.exec(await markdown(path))
    if (!match) return []
    const { status, sessions } = Bun.YAML.parse(match[1]!) as { status: string; sessions: string[] }
    if (status !== "promoted" || !Array.isArray(sessions) ||
        !sessions.every((s) => typeof s === "string" && /^[a-f0-9]{16}$/.test(s))) return []
    const listed = new Set(sessions)
    const lines = match[2]!.split("\n")
    if (listed.size < 2 || lines[2] !== `Promoted to ${rule} with ${sessions.length} supporting sessions.`) return []
    const earliest = new Map<string, string>()
    for (const line of lines) {
      if (line.length > 1600) continue // Three 500-character fields plus the support metadata.
      const row = /^- (\d{4}-\d\d-\d\d) · Support · ([a-f0-9]{16}) · .+ — .+ \(.+\)$/.exec(line)
      if (!row) continue
      const at = row[1]!
      const session = row[2]!
      if (!listed.has(session) || !Number.isFinite(Date.parse(at)) || !new Date(at).toISOString().startsWith(at)) continue
      const prior = earliest.get(session)
      if (!prior || at < prior) earliest.set(session, at)
    }
    return Array.from(earliest, ([session, at]) => ({ session, at })).sort((a, b) => a.at.localeCompare(b.at))
  } catch {
    return []
  }
}
