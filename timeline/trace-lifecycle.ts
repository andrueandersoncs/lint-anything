import { lstat, readdir } from "node:fs/promises"
import type { Life } from "./trace-types.ts"
import { redactViewer } from "./privacy.ts"

// Read only recognized rule records in the same checkout. In particular,
// never open an unused final pair, selectors' target files or a transcript.
function identify(path: string) {
  // loadPolicies accepts every Markdown filename recursively, including
  // spaces and periods. These paths come from the directory walk only.
  if (path.startsWith("rules/") && path.endsWith(".md"))
    return { family:"artifact" as const, rule:path.slice(6, -3), stage:"active" }
  const match = /^(rules|session|examples|candidates|history|drafts)\/(.+)$/.exec(path)
  if (!match) return
  const [,area,suffix] = match
  if (area === "drafts" && suffix!.endsWith("/final.json")) return
  // Selector eligibility cases belong to the project policy, even when
  // the policy itself is in a directory called "session".
  const matches = area === "examples" ? /^(.*)\.matches\.json$/.exec(suffix!) :
    area === "drafts" ? /^(.*)\/matches\.json$/.exec(suffix!) : null
  const sessionRecord = area === "drafts" ? /^session\/[a-z0-9_-]+\/(rule\.md|examples\.json|tried\.json)$/ :
    area === "history" ? /^session\/[a-z0-9_-]+\/[^/]+\.md$/ : /^session\/[a-z0-9_-]+\.(json|md)$/
  const family = area === "session" || !matches && area !== "rules" && sessionRecord.test(suffix!) ?
    "session" as const : "artifact" as const
  const tail = family === "session" && area !== "session" ? suffix!.slice(8) : suffix!
  const draft = family === "session"
    ? /^(.*)\/(rule\.md|examples\.json|tried\.json)$/.exec(tail)
    : /^(.*)\/(policy\.md|examples\.json|tried\.json|evidence\/[\w-]+\.json)$/.exec(tail)
  const review = /^(.*)\/\d{4}-\d\d-\d\dT[0-9.-]+Z\.md$/.exec(tail)
  const rule = matches ? matches[1] : area === "drafts" ? draft?.[1] : area === "history" ? review?.[1] :
    area === "examples" ? /^(.*)\.json$/.exec(tail)?.[1] : /^(.*)\.md$/.exec(tail)?.[1]
  if (!rule || !/^[\w-]+(?:\/[\w-]+)*$/.test(rule)) return
  const stage = matches ? area === "drafts" ? "draft matches" : "match examples" :
    area === "candidates" ? "candidate" : area === "history" ? "review" :
    area === "drafts" && draft![2]!.startsWith("evidence/") ? "supporting cases" :
    area === "drafts" ? draft![2] === "tried.json" ? "attempts" :
    draft![2] === "examples.json" ? "draft examples" : "draft" : area === "examples" ? "examples" : "active"
  return { rule, family, stage }
}

const opaque = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{16}$/.test(id)

function evidence(file: Life, fields: Record<string, unknown>) {
  if (typeof fields.status === "string" && /^(pending|dismissed|expired|conflicted|promoted)$/.test(fields.status))
    file.status = fields.status
  if (typeof fields.expires === "string" && /^\d{4}-\d\d-\d\d$/.test(fields.expires)) file.expires = fields.expires
  const seen = new Set<string>()
  file.evidence = []
  if (file.family === "artifact") {
    if (!Array.isArray(fields.sessions) || !fields.sessions.every(opaque)) return
    for (const id of fields.sessions) seen.add(id)
    for (const [, kind, session, context] of file.text.matchAll(/^- \d{4}-\d\d-\d\d · (Support|Conflict) · ([a-f0-9]{16}) · (.+)$/gm)) {
      if (kind === "Support" && !seen.has(session!)) continue
      file.evidence.push({ session:session!, kind:kind === "Support" ? "support" : "conflict", scope:context })
    }
  } else {
    if (!Array.isArray(fields.evidence) || !fields.evidence.every(e => opaque(e?.session) && opaque(e?.incident))) return
    file.direct = fields.direct === true
    for (const e of fields.evidence) {
      seen.add(e.session)
      file.evidence.push({ kind:"support", session:e.session, incident:e.incident,
        origin:e.origin === "live" ? "live" : "history", scope:typeof e.scope === "string" ? redactViewer(e.scope) : undefined })
    }
    if (Array.isArray(fields.objections)) for (const e of fields.objections) {
      if (!opaque(e?.session) || !opaque(e?.incident) || !["exception","conflict"].includes(e.kind)) continue
      file.evidence.push({ kind:e.kind, session:e.session, incident:e.incident,
        origin:e.origin === "live" ? "live" : "history", scope:typeof e.scope === "string" ? redactViewer(e.scope) : undefined })
    }
  }
  file.support = seen.size
}

// Use only the already permitted preview. A malformed or unusually large
// record is still inspectable without inferring its scope or provenance.
type GuardPreview = (guard: unknown) => string | undefined
function describe(file: Life, guardPreview?: GuardPreview) {
  // A policy named session/foo and the session rule foo share the
  // examples and review directories. Their file formats distinguish them.
  if (file.family === "session" && (
    file.stage === "review" && file.text.split(/\r?\n/, 1)[0] === "# Review of session/" + file.rule ||
    ["examples","draft examples"].includes(file.stage) && file.text.trimStart().startsWith("{")
  )) {
    file.family = "artifact"
    file.rule = "session/" + file.rule
  }
  if (file.stage === "review") {
    let report = file.text.replaceAll("\r\n", "\n")
    // The correction is supplied by the author. Exclude it, as well as
    // fenced definitions, when finding structural changes and earlier IDs.
    if (file.family === "artifact") {
      const opening = "# Review of " + file.rule + "\n\n"
      const marker = "\n\nDraft in `.lint-anything/drafts/" + file.rule + "`\n"
      const end = report.indexOf(marker)
      if (report.startsWith(opening) && end > opening.length) {
        file.correction = report.slice(opening.length, end)
        report = report.slice(end + marker.length)
      }
    }
    const outside = report.replace(/^~~~~\n.*?^~~~~$/gms, "")
    file.candidate = /^Candidate rule ([a-z0-9][a-z0-9-]{0,79}) · /m.exec(outside)?.[1]
    const pattern = file.family === "session" ? /^\.lint-anything\/session\/([\w-]+)\.md$/gm : /^## Original ([\w/-]+)$/gm
    file.changed = [...outside.matchAll(pattern)].map(match => match[1]!).filter(id => id !== file.rule)
    return
  }
  if (!["active", "draft", "candidate"].includes(file.stage)) return
  const header = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s.exec(file.text)
  if (!header) return
  try {
    const fields = Bun.YAML.parse(header[1]!) as Record<string, unknown>
    if (file.stage === "candidate") return evidence(file, fields)
    if (typeof fields.match === "string" && fields.match.length <= 2000) file.condition = redactViewer(fields.match)
    if (file.family === "session" && fields.when !== undefined) {
      const guard = guardPreview?.(fields.when)
      file.condition = [guard ? redactViewer(guard) : "Entry condition unavailable", file.condition]
        .filter(Boolean).join(" and ")
    }
    if (Array.isArray(fields.parents) && fields.parents.length <= 100 &&
      fields.parents.every(id => typeof id === "string" && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)))
      file.parents = fields.parents.map(id => redactViewer(id))
    if (Array.isArray(fields.conflicts) && fields.conflicts.every(id => typeof id === "string" && /^[a-z0-9_-]+$/.test(id)))
      file.conflicts = fields.conflicts.map(id => redactViewer(id))
    if (file.stage !== "active") return
    const criteria = fields.criteria as Record<string, unknown> | undefined
    const body = file.text.slice(header[0].length).trim()
    if (!body || !criteria || typeof criteria.true !== "string" || typeof criteria.false !== "string") return
    const limit = (text: string, size: number) => text.length <= size ? text : text.slice(0, size - 1) + "…"
    file.preview = { family:file.family, rule:file.rule, instruction:limit(body, 1000),
      violation:limit(redactViewer(criteria.true), 400), compliance:limit(redactViewer(criteria.false), 400) }
    if (body.length > 1000 || criteria.true.length > 400 || criteria.false.length > 400) file.preview.limited = true
    if (file.family === "session" && fields.enforce !== undefined) {
      const guard = guardPreview?.(fields.enforce)
      if (!guard) file.preview.limited = true
      else file.preview.condition = "Check behavior when " + redactViewer(guard)
    }
  } catch { /* No inferred fields for unreadable frontmatter. */ }
}

export async function lifecycle(guardPreview?: GuardPreview) {
  const root = ".lint-anything"
  const entries: Life[] = []
  if (!(await lstat(root).catch(() => undefined))?.isDirectory()) return entries
  let budget = 12 * 1024 * 1024
  async function visit(prefix: string) {
    const children = await readdir(root + "/" + prefix, { withFileTypes:true }).catch(() => [])
    for (const child of children) {
      const path = prefix + "/" + child.name
      if (child.isDirectory()) {
        if (prefix === "rules" || prefix.startsWith("rules/") || /^[\w-]+$/.test(child.name)) await visit(path)
        continue
      }
      const identified = identify(path)
      if (!child.isFile() || !identified) continue
      const full = root + "/" + path
      const stat = await lstat(full).catch(() => undefined)
      if (!stat?.isFile()) continue
      let text = "Record exceeds the preview limit. Inspect the project file locally."
      if (stat.size <= Math.min(budget, 2*1024*1024)) {
        text = redactViewer(await Bun.file(full).text().catch(() => "Record unavailable."))
        budget -= stat.size
      }
      const file: Life = { ...identified, path:full, text, at:stat.mtimeMs }
      describe(file, guardPreview)
      entries.push(file)
    }
  }
  for (const area of ["session","rules","candidates","history","examples","drafts"]) {
    if ((await lstat(root + "/" + area).catch(() => undefined))?.isDirectory()) await visit(area)
  }
  const nodes = new Map(entries.filter(f => f.stage === "active" && f.family === "session").map(f => [f.rule, f]))
  for (const file of entries) if (file.preview) {
    const context = [file.condition ?? (file.parents?.length ? "Any parent matches" : "Project work")]
    if (file.preview.condition) context.push(file.preview.condition)
    const parents = new Set(file.parents)
    for (const id of parents) {
      if (context.length > 8) { file.preview.limited = true; break }
      const node = nodes.get(id)
      context.push(id + " · " + (node?.condition ?? "Unavailable"))
      for (const parent of node?.parents ?? []) parents.add(parent)
    }
    const condition = context.join("\n")
    file.preview.condition = condition.length <= 800 ? condition : condition.slice(0, 799) + "…"
    if (condition.length > 800) file.preview.limited = true
  }
  return entries
}
