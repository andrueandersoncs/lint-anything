import { el, format, icon } from "./dom.js"

export const labels = {
  prompt: "User prompt", request: "Proposed action", result: "Tool result", stop: "Final response",
  start: "Session start", resume: "Resumed", cancel: "Canceled", history: "Import", review: "Review"
}
export const hosts = { codex: "Codex", claude: "Claude Code", antigravity: "Antigravity", helper: "Helper" }
export const subjects = { session: "Agent actions and replies", artifact: "Code and project data" }
// New matches have local labels. Older traces include the ID in the instructions.
// Check against the definitions at the time of this event, including replay edits.
export const isSession = ask => ["session", "replay"].includes(ask.source)
export const checkTarget = (ask, item) => isSession(ask) &&
  /^(Match|Compatible|Conflict|Guard|Violation|Compliance|Resolved) \[([^\]]+)\]/.exec(item.label ?? item.instructions)
export function checkSubject(rules, id) {
  const rule = rules.get(id)
  if (rule?.project) return "Project rule “" + rule.project + "”"
  if (id === "@project") return "Project work condition"
  return (rule && !rule.criteria ? "Routing condition" : "Rule") + " “" + id + "”"
}
export function learningTitle(e) {
  if (e.learned?.length) return "Verified and learned"
  if (e.repeats?.length) return "Feedback repeated"
  if (e.offers) return "Learning suggested"
  if (e.kind === "history") return "Past sessions"
  if (e.kind === "candidate" || e.title?.startsWith("record · ")) return "Supporting evidence"
  if (e.title === "extract") return "Proposed lesson"
  return "Rule review"
}
export const tags = ["irrelevant", "duplicate", "mistimed", "incorrect", "missing", "trivial", "unrelated", "overlap", "useful"]
export const count = (n, noun) => format(n) + " " + noun + (n === 1 ? "" : "s")
export const sum = (list, field) => list.reduce((n, item) => n + (item[field] ?? 0), 0)
export const stamp = (t, ms = false) => new Date(t).toISOString().slice(0, ms ? 23 : 19).replace("T", " ") + " UTC"
export const score = value => Number.isFinite(value) ? value.toFixed(4) : "—"
export const price = value => Number.isFinite(value) ? "$" + (value === 0 ? "0" : value.toFixed(7)) : "—"
export const code = value => el("code", "", String(value))
export const muted = (...content) => el("div", "tr-muted", ...content)
export const pre = data => el("pre", "tr-pre", typeof data === "string" ? data : JSON.stringify(data, null, 2))
export const row = (...content) => el("div", "tr-row", ...content)
export const pair = (...content) => el("div", "tr-pair", ...content)
export const heading = (...content) => el("h3", "", ...content)
export const field = (label, input) => el("label", "tr-field", label, input)
export const panel = (...content) => el("section", "tr-panel", ...content)
export const hint = (...content) => el("p", "tr-hint", ...content)
export const empty = (...content) => el("div", "tr-empty", ...content)
export const status = (message, kind) => el("span", "tr-status " + (kind || ""), message)

export function button(content, action, cls = "tr-btn", pressed) {
  const node = el("button", cls, ...(Array.isArray(content) ? content : [content]))
  node.type = "button"
  node.onclick = action
  if (pressed != null) node.setAttribute("aria-pressed", String(pressed))
  return node
}

export function choice(label, options, selected, onChange) {
  const select = el("select", "")
  select.setAttribute("aria-label", label)
  for (const option of options) {
    const [value, text] = Array.isArray(option) ? option : [option, option]
    select.append(Object.assign(el("option", "", text), { value }))
  }
  if (selected != null) select.value = String(selected)
  if (onChange) select.onchange = () => onChange(select.value)
  return select
}

export function search(label, onInput) {
  const input = el("input", "")
  input.type = "search"
  input.placeholder = label
  input.setAttribute("aria-label", label)
  input.oninput = () => onInput(input.value.trim().toLowerCase())
  return el("div", "search", icon("search"), input)
}

export function tabs(items, current, onChange, label) {
  const bar = el("nav", "tr-tabs")
  bar.setAttribute("aria-label", label)
  for (const [value, title] of items)
    bar.append(button(title, () => onChange(value), "", current === value))
  return bar
}

// Large traces can have hundreds of requests. Defer constructing hidden payloads.
export function expand(title, build, cls = "") {
  const details = el("details", "tr-more " + cls, el("summary", "", icon("right"), title))
  details.ontoggle = () => {
    if (!details.open) return
    details.ontoggle = null
    details.append(build())
  }
  return details
}

export function listBox(entries, build, none, size = 30) {
  const list = el("div", "tr-list")
  if (!entries.length) return empty(none)
  let start = 0
  function append() {
    const end = Math.min(start + size, entries.length)
    for (; start < end; start++) list.append(build(entries[start], start))
    if (start < entries.length) {
      const more = button("Show more · " + format(entries.length - start) + " remaining", () => {
        more.remove()
        append()
      })
      list.append(more)
    }
  }
  append()
  return list
}

export function statStrip(values) {
  return el("div", "tr-stats", ...values.map(([value, label]) =>
    el("span", "", el("b", "", String(value)), " " + label)))
}

export function grouped(items, by) {
  const map = new Map()
  for (const item of items) {
    const id = by(item)
    if (!map.has(id)) map.set(id, [])
    map.get(id).push(item)
  }
  return map
}
