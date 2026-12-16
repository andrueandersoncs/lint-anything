// Only text with a file location is eligible. Never open the path or invoke a
// selector here. Both sides come from the items the lint engine judged.
import { sampleOwner, type Flag } from "./activity.ts"
import { safeSource } from "./privacy.ts"
import { claim, hold, withCache } from "./private-cache.ts"

interface Selection {
  text: string
  path?: string
  lines?: readonly [number, number]
  media?: readonly string[]
}

interface Fix {
  rule: string
  start: number
  afterStart: number
  location: string
  before: string
  after: string
  reason: string
}

function fileText(item: Selection) {
  if (!item.path || !item.lines || item.media?.length || item.text.length > 32768) return
  let text = item.text
  if (!safeSource(item.path, text)) return
  const [start, end] = item.lines
  // select.js present adds a location and optional context. Only retain the
  // item itself, and skip ambiguous boundaries or mismatched locations.
  if (text.startsWith("location: ")) {
    const header = "location: " + item.path
    if (!text.startsWith(header + "\n\n") && !text.startsWith(`${header} (lines ${start}-${end})\n\n`)) return
    const marker = "\n\nitem:\n"
    const offset = text.indexOf(marker)
    if (offset < 0 || offset !== text.lastIndexOf(marker)) return
    text = text.slice(offset + marker.length)
  }
  if (text.replace(/\r?\n$/, "").split("\n").length === end - start + 1) return text
}

export interface Candidate {
  flag: Flag
  item: Selection
  reason: string
}

// Bind the excerpt to the full judged input without storing its context.
const scope = (flag: Flag) => flag.key + ":" + flag.fingerprint

// The temporary decryption key is consumed along with the original finding.
export function stage(candidates: Candidate[]) {
  if (!candidates.length) return
  withCache("create", db => {
    for (const { flag, item } of candidates) {
      const text = fileText(item)
      if (text) flag.preview = hold(db, scope(flag), { text, start: item.lines![0] }, 30 * 60_000)
    }
  })
}

// Keep just the changed region plus up to two lines of context. A large
// rewrite or several distant edits would make a misleading spot check.
function excerpt(before: string, after: string) {
  const lines = (source: string) => source.replace(/\r?\n$/, "").split(/\r?\n/)
  const a = lines(before), b = lines(after)
  const size = Math.min(a.length, b.length)
  let first = 0, last = 0
  while (first < size && a[first] === b[first]) first++
  if (first === a.length && first === b.length) return
  while (last < size - first && a.at(-1 - last) === b.at(-1 - last)) last++
  const offset = Math.max(0, first - 2)
  const tail = Math.max(0, last - 2)
  const slice = (input: string[]) => input.slice(offset, input.length - tail).join("\n")
  if (Math.max(a.length, b.length) - tail - offset > 12) return
  const left = slice(a), right = slice(b)
  if (Math.max(left.length, right.length) > 2000) return
  return { offset, before: left, after: right, length: a.length - offset - tail }
}

export function keepFixes(owner: string, passed: (Candidate & { rule: string })[]) {
  if (!passed.length) return
  withCache("write", db => {
    for (const { rule, flag, item, reason } of passed) {
      if (!flag.preview) continue
      const original = claim<{ text: string, start: number }>(db, scope(flag), flag.preview)
      const text = fileText(item)
      if (!original || !text) continue
      const change = excerpt(original.text, text)
      if (!change || !safeSource(item.path!, change.before) || !safeSource(item.path!, reason)) continue
      const start = original.start + change.offset
      const end = start + change.length - 1
      const sample: Fix = {
        rule, start, afterStart: item.lines![0] + change.offset, before: change.before, after: change.after,
        location: item.path + ":" + start + (end > start ? "-" + end : ""),
        reason: reason.length <= 400 ? reason : ""
      }
      const key = owner + ":" + rule
      db.run("INSERT INTO samples(rule, day, entry) VALUES (?, date('now'), ?)", [key, JSON.stringify(sample)])
      db.run(`DELETE FROM samples WHERE rule = ? AND id NOT IN
        (SELECT id FROM samples WHERE rule = ? ORDER BY id DESC LIMIT 3)`, [key, key])
    }
  })
}

export function readSamples(rule: string) {
  const owner = sampleOwner(rule)
  if (!owner) return []
  return withCache("read", db => db.query<{ day: string, entry: string }, [string]>(
    "SELECT day, entry FROM samples WHERE rule = ? AND day >= date('now', '-89 days') ORDER BY id DESC LIMIT 3"
  ).all(owner + ":" + rule).map(({ day, entry }) => ({ ...JSON.parse(entry) as Fix, day }))) ?? []
}
