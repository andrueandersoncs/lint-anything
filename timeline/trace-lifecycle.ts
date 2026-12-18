import { lstat, readdir } from "node:fs/promises"
import type { Life } from "./trace-types.ts"
import { redactViewer } from "./privacy.ts"

// Read only recognized rule records in the same checkout. In particular,
// never open an unused final pair, selectors' target files or a transcript.
function identify(path: string) {
  const match = /^(rules|session|examples|candidates|history|drafts)\/(.+)$/.exec(path)
  if (!match) return
  const [,area,suffix] = match
  // Selector eligibility cases belong to the project policy, even when
  // the policy itself is in a directory called "session".
  const matches = area === "examples" ? /^(.*)\.matches\.json$/.exec(suffix!) :
    area === "drafts" ? /^(.*)\/matches\.json$/.exec(suffix!) : null
  const family = area === "session" || !matches && area !== "rules" && suffix!.startsWith("session/") ?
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

// Use only the already permitted preview. A malformed or unusually large
// record is still inspectable without inferring its scope or provenance.
function describe(file: Life) {
  if (!["active", "draft", "candidate"].includes(file.stage) || file.text.length > 128 * 1024) return
  const header = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s.exec(file.text)?.[1]
  if (!header) return
  try {
    const fields = Bun.YAML.parse(header) as Record<string, unknown>
    if (file.stage === "candidate") {
      if (typeof fields.status === "string" && /^(pending|dismissed|expired|conflicted|promoted)$/.test(fields.status))
        file.status = fields.status
      const sessions = file.family === "artifact" ? fields.sessions :
        Array.isArray(fields.evidence) && fields.evidence.map(e => e?.session)
      if (Array.isArray(sessions) && sessions.every(id => typeof id === "string" && /^[a-f0-9]{16}$/.test(id)))
        file.support = new Set(sessions).size
      return
    }
    if (typeof fields.match === "string" && fields.match.length <= 2000) file.condition = redactViewer(fields.match)
    if (Array.isArray(fields.parents) && fields.parents.length <= 100 &&
      fields.parents.every(id => typeof id === "string" && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)))
      file.parents = fields.parents.map(id => redactViewer(id))
  } catch { /* No inferred fields for unreadable frontmatter. */ }
}

export async function lifecycle() {
  const root = ".lint-anything"
  const entries: Life[] = []
  if (!(await lstat(root).catch(() => undefined))?.isDirectory()) return entries
  let budget = 12 * 1024 * 1024
  async function visit(prefix: string) {
    const children = await readdir(root + "/" + prefix, { withFileTypes:true }).catch(() => [])
    for (const child of children) {
      const path = prefix + "/" + child.name
      if (child.isDirectory()) {
        if (/^[\w-]+$/.test(child.name)) await visit(path)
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
      const file = { ...identified, path:full, text, at:stat.mtimeMs }
      describe(file)
      entries.push(file)
    }
  }
  for (const area of ["session","rules","candidates","history","examples","drafts"]) {
    if ((await lstat(root + "/" + area).catch(() => undefined))?.isDirectory()) await visit(area)
  }
  return entries
}
