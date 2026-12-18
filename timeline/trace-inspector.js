import { el, format, icon } from "./dom.js"
import {
  button, choice, code, count, empty, expand, heading, hint, listBox, muted, pair, panel,
  pre, price, row, score, search, stamp, status
} from "./trace-dom.js"

const ms = n => format(n) + " ms"
const parsed = q => /^(Match|Compatible|Violation|Compliance|Resolved) \[([^\]]+)\]/.exec(q.instructions)
const models = e => e.steps.filter(step => step.kind === "model")
const steps = (e, kind) => e.steps.filter(step => step.kind === kind)
const rejected = (p, match) => p != null && (match === .8 ? p <= .2 : 1 - p >= match)
const ruleScore = (p, match) => p >= match ? "Matched" : rejected(p, match) ? "Rejected" : "Uncertain"
const keyed = items => new Map((items ?? []).map(item => [item.id, item]))
const groupTitle = ask => {
  if (!["session", "replay"].includes(ask.source)) return ask.source
  const question = ask.questions[0]?.instructions ?? ""
  return parsed({ instructions: question })?.[1] || question.split(":")[0].slice(0, 46) || "Session"
}

function requests(provider, selected) {
  const parts = el("div", "tr-stack")
  for (const [i, r] of provider.requests.entries()) {
    const estimate = r.tokens == null || r.attempts.length !== 1 ? null : r.tokens * (provider.inputTokenPrice ??
      (provider.format === "gemini" && provider.model === "gemini-decision-2" ? 1e-7 : NaN))
    const title = ["Request " + (i + 1), count(r.indices.length, "question"),
      r.tokens == null ? "Usage unknown" : format(r.tokens) + " tokens", price(estimate)].join(" · ")
    const item = expand(title, () => {
      const content = el("div", "tr-stack",
        muted(format(r.bytes) + " bytes · Digest ", code(r.digest)),
        muted("Question numbers in this request"),
        code(r.indices.map(n => n + 1).join(", ")))
      if (r.padding.length) content.append(muted("Padding"), code(r.padding.map(n => n + 1).join(", ")))
      for (const [j, attempt] of r.attempts.entries()) {
        content.append(el("div", "tr-record",
          pair(heading("Attempt " + (j + 1)), status(attempt.status == null ? "Unavailable" : "HTTP " + attempt.status)),
          muted(stamp(attempt.started, true) + " · " + ms(attempt.ms)), attempt.error ? hint(attempt.error) : ""))
      }
      content.append(expand("All request scores", () => pre(r.indices.map((q, i) =>
        ({ question: q + 1, score: r.scores[i], error: r.errors[i] })))))
      return content
    })
    if (r.indices.includes(selected)) item.classList.add("tr-current")
    parts.append(item)
  }
  return parts
}

function questionDetails(ask, q, ordinal, annotate) {
  const item = ask.questions[q]
  if (!item) return empty("Question unavailable.")
  const target = ["session", "replay"].includes(ask.source) ? parsed(item) : null
  const probability = ask.scores[q]
  const details = el("div", "tr-stack",
    pair(heading("Question " + (q + 1)), status("P(yes) " + score(probability), "accent")),
    el("div", "tr-text", item.instructions),
    el("dl", "tr-criteria", el("dt", "", "Yes"), el("dd", "", item.criteria.true),
      el("dt", "", "No"), el("dd", "", item.criteria.false)))
  if (item.mediaCount) details.append(muted(count(item.mediaCount, "attachment") + " · Content omitted"))
  if (ask.errors?.[q]) details.append(hint(ask.errors[q]))
  if (Number.isFinite(probability)) {
    const marker = el("span", "")
    marker.style.width = 100 * probability + "%"
    details.append(el("div", "tr-probability", marker), muted("Exact score · ", code(probability)))
  }
  const { match, verdict } = ask.thresholds ?? { match: .8, verdict: .8 }
  const no = threshold => +(1 - threshold).toPrecision(10)
  if (target) details.append(muted(target[1] === "Match" ? "Match ≥ " + match + " · Reject ≤ " + no(match) + " · Otherwise uncertain" :
    target[1] === "Compatible" ? "Keep guidance ≥ " + match :
    "A verdict needs one score ≥ " + verdict + " and its opposite ≤ " + no(verdict) + ". Resolution also requires a confirmed retry."))
  if (annotate) details.append(annotate(target?.[2], ordinal + "." + (q + 1), target ? "session" : undefined))
  details.append(expand("Input shared by this batch", () => pre(ask.state)))
  if (ask.cascade) details.append(expand("How model scores combine", () => pre(ask.cascade)))
  for (const p of ask.providers ?? []) {
    const j = p.indices.indexOf(q)
    const duplicate = p.duplicates.find(([id]) => id === q)
    const request = p.requests.findIndex(r => r.indices.includes(q))
    const label = p.cached.includes(q) ? "Cached" : duplicate ? "Reused question " + (duplicate[1] + 1) :
      request >= 0 ? "Request " + (request + 1) : j < 0 ? "Not asked" : "No request"
    const provider = el("section", "tr-record",
      pair(heading(p.model), status(p.role)),
      muted([p.format, label, "P(yes) " + score(p.scores[j])].join(" · ")),
      muted("Target · ", code(p.key)),
      muted([count(p.requests.length, "request"), format(p.cached.length) + " cached",
        format(p.duplicates.length) + " deduplicated"].join(" · ")))
    if (p.errors[j]) provider.append(hint(p.errors[j]))
    provider.append(requests(p, q))
    details.append(provider)
  }
  return details
}

export function inspector(asks, annotate, start = [0, 0]) {
  if (!asks.length) return empty("No decision-model questions recorded at this event.")
  const detail = panel()
  const list = el("div", "tr-scroll")
  function select(i, q) {
    const ask = asks[i]
    const options = ask.questions.map((item, n) => {
      const target = ["session", "replay"].includes(ask.source) ? parsed(item) : null
      const title = target ? target[1] + " · " + target[2] : item.instructions.slice(0, 62)
      return [n, (n + 1) + " / " + ask.questions.length + "   ·   " + score(ask.scores[n]) + "   ·   " + title]
    })
    const picker = choice("Question and probability", options, q, value => {
      select(i, Number(value))
      detail.querySelector("select")?.focus({ preventScroll: true })
    })
    for (const [n, item] of Array.from(list.children).entries()) item.setAttribute("aria-pressed", String(n === i))
    detail.replaceChildren(pair(heading("Batch " + (i + 1)), status(ask.status)),
      muted((ask.started ? stamp(ask.started, true) + " · " : "") + ms(ask.ms)), picker,
      questionDetails(ask, q, i + 1, annotate))
  }
  for (const [i, ask] of asks.entries()) {
    const total = ask.providers?.reduce((n, p) => n + p.requests.length, 0)
    list.append(button([pair(heading((i + 1) + " · " + groupTitle(ask)), code(ms(ask.ms))),
      muted([count(ask.questions.length, "question"), total == null ? ask.status : count(total, "request")].join(" · ")),
      muted(ask.providers?.map(p => p.model).join(" → ") ?? "")], () => select(i, 0), "tr-card"))
  }
  select(...start)
  return el("div", "tr-split", el("section", "tr-stack", heading("Decision batches"), list,
    muted("Each batch can span several requests. Attempts may overlap. Reported usage may omit retries.")), detail)
}

// Keep only ancestors of the selected node and applicable or changed paths
// expanded initially. Every recorded node is directly addressable by ID.
function diagram(rules, graph, selected, changed, choose, labels, all, match) {
  const container = el("div", "tr-graph")
  const subset = new Set([selected])
  for (const [id, node] of graph) {
    if (all || graph.size <= 12 || !rules.get(id)?.parents?.length || changed.has(id) ||
        (node.score != null && !rejected(node.score, match))) subset.add(id)
  }
  for (const id of subset) for (const parent of rules.get(id)?.parents ?? []) subset.add(parent)
  const levels = new Map()
  function level(id) {
    if (!levels.has(id)) {
      levels.set(id, 0)
      levels.set(id, Math.max(0, ...(rules.get(id)?.parents ?? []).map(p => level(p) + 1)))
    }
    return levels.get(id)
  }
  const rows = []
  for (const id of subset) {
    if (!graph.has(id)) continue
    const n = level(id)
    ;(rows[n] ??= []).push(id)
  }
  const nodes = new Map()
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  svg.setAttribute("aria-hidden", "true")
  container.append(svg)
  for (const ids of rows) {
    if (!ids) continue
    ids.sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    const strip = el("div", "tr-level")
    for (const id of ids) {
      const g = graph.get(id)
      const state = labels(id)
      const text = g.source === "pruned" ? "No question" : score(g.score) + (g.source === "reused" ? " ↺" : "")
      const node = button([code(id), el("span", "", state), muted(text)], () => choose(id), "tr-node", selected === id)
      if (changed.has(id)) node.prepend(el("small", "", "Changed"))
      node.dataset.state = state
      nodes.set(id, node)
      strip.append(node)
    }
    container.append(strip)
  }
  function draw() {
    if (!container.isConnected) return
    const { x, y } = container.getBoundingClientRect()
    const points = new Map()
    for (const [id, node] of nodes) {
      const rect = node.getBoundingClientRect()
      points.set(id, { x: rect.x + rect.width / 2 - x + container.scrollLeft,
        top: rect.y - y + container.scrollTop, bottom: rect.bottom - y + container.scrollTop })
    }
    svg.replaceChildren()
    for (const [id, end] of points) {
      for (const parent of rules.get(id)?.parents ?? []) {
        const start = points.get(parent)
        if (!start) continue
        const path = document.createElementNS(svg.namespaceURI, "path")
        const midpoint = (start.bottom + end.top) / 2
        path.setAttribute("d", "M" + start.x + " " + start.bottom + " C" + start.x + " " + midpoint +
          " " + end.x + " " + midpoint + " " + end.x + " " + end.top)
        if (id === selected || parent === selected) path.classList.add("tr-path")
        svg.append(path)
      }
    }
  }
  requestAnimationFrame(() => {
    draw()
    const target = nodes.get(selected)
    if (target) {
      container.scrollLeft = target.offsetLeft - Math.max(0, (container.clientWidth - target.offsetWidth) / 2)
      container.scrollTop = target.offsetTop - Math.max(0, (container.clientHeight - target.offsetHeight) / 2)
    }
  })
  // Bound observation to this graph's lifetime, even during fast navigation.
  const watcher = new ResizeObserver(draw)
  watcher.observe(container)
  const removal = new MutationObserver(() => {
    if (container.isConnected) return
    watcher.disconnect()
    removal.disconnect()
  })
  removal.observe(document.body, { childList: true, subtree: true })
  return container
}

function questionsFor(event, id, open) {
  const rows = []
  for (const [b, ask] of models(event).entries()) {
    if (ask.source !== "session") continue
    for (const [q, item] of ask.questions.entries()) {
      const target = parsed(item)
      if (target?.[2] !== id) continue
      rows.push(button([el("span", "", target[1]), code(score(ask.scores[q])),
        el("span", "", "Batch " + (b + 1), icon("right"))], () => open(b, q), "tr-check"))
    }
  }
  return rows
}

export function graphView({ event, prior, node, onSelect, annotate, openQuestions, openRule, jump }) {
  const match = event.thresholds?.match ?? .8
  const graph = keyed(event.graph)
  const rules = keyed(event.rules)
  const decisions = keyed(event.decisions)
  if (!graph.size) return empty(event.skipped ?? "No session matching graph captured for this event.")
  const older = prior.findLast(e => e.graph?.length)
  const previous = keyed(older?.graph)
  const reasons = new Map(steps(event, "disclosure").map(s => [s.rule, s.reason]))
  const changed = new Set()
  const state = (id, current = event, g = graph.get(id)) => {
    if (current.sent.includes(id)) return "Sent"
    if (current.matched.includes(id)) return g.reason === "Already sent" ? "Already sent" : "Withheld"
    if (g.source === "pruned") return "Pruned"
    if (g.reason === "Explicit rule conflict" || g.reason === "Compatibility unconfirmed") return "Suppressed"
    return ruleScore(g.score, match)
  }
  if (older) {
    for (const [id, g] of graph) {
      const old = previous.get(id)
      if (!old || g.score !== old.score || g.compatible !== old.compatible || g.reason !== old.reason ||
          event.versions?.[id] !== older.versions?.[id] || state(id) !== state(id, older, old)) changed.add(id)
    }
  }
  const removed = Array.from(previous.keys()).filter(id => !graph.has(id))
  const left = el("section", "tr-stack")
  const right = panel()
  let showAll = graph.size <= 12
  const ids = Array.from(graph.keys())
  const picker = choice("Select any rule", ids.map(id => [id, id + " · " + state(id)]), node, choose)
  function choose(id, initial = false) {
    const within = left.contains(document.activeElement)
    node = id
    onSelect?.(id, initial)
    const g = graph.get(id)
    const old = previous.get(id)
    const rule = rules.get(id)
    const decision = decisions.get(id)
    const version = event.versions?.[id]
    const disclosure = reasons.get(id)
    picker.value = id
    left.replaceChildren(pair(heading("Matching graph"), muted(count(ids.length, "node") + " · ↺ reused")), picker)
    const tree = diagram(rules, graph, id, changed, choose, key => state(key), showAll, match)
    left.append(tree)
    if (ids.length > 12) {
      const hidden = ids.length - tree.querySelectorAll("button").length
      if (showAll || hidden) left.append(button(showAll ? "Show relevant paths" : "Show " + hidden + " more nodes", () => {
        showAll = !showAll
        choose(id)
      }))
    }
    left.append(muted("Match ≥ " + match + " · Reject ≤ " + +(1 - match).toPrecision(10) + " · Otherwise uncertain"))
    if (older) left.append(expand(count(changed.size, "change") + " · " + removed.length + " removed since previous assessment", () =>
      el("div", "tr-stack", ...Array.from(changed, key => button([code(key), muted((previous.has(key)
        ? state(key, older, previous.get(key)) : "New") + " → " + state(key) + " · " +
        score(previous.get(key)?.score) + " → " + score(graph.get(key).score))], () => choose(key), "tr-card")),
      ...removed.map(key => muted(key + " · removed")))))
    right.replaceChildren(pair(heading(id), status(state(id), event.sent.includes(id) ? "green" : "")))
    if (version) right.append(muted("Version · ", code(version)))
    if (rule?.match) right.append(el("p", "", rule.match))
    right.append(muted((g.source === "asked" ? "Evaluated now" : g.source === "pruned" ? "Skipped" : "Reused") +
      " · " + (old ? score(old.score) + " → " : "") + score(g.score)))
    if (rule?.parents?.length) right.append(row(muted("Parents"), ...rule.parents.map(p =>
      button(p, () => choose(p), "tr-link"))))
    if (g.reason || disclosure) right.append(hint(g.reason || disclosure))
    if (g.source === "reused") {
      const source = prior.findLast(e => e.graph?.some(prev => prev.id === id && prev.source === "asked"))
      if (source && source.versions?.[id] === version && source.graph.some(prev => prev.id === id && prev.score === g.score))
        right.append(button("Previous matching answer · " + stamp(source.at), () => jump(source.id, id), "tr-link"))
      else right.append(muted("Origin of the reused score unavailable."))
    }
    if (rule?.body) right.append(el("div", "tr-instruction", rule.body))
    const checks = questionsFor(event, id, openQuestions)
    if (checks.length) right.append(el("div", "tr-checks", ...checks))
    if (decision) right.append(muted("Verdict · " + decision.verdict + (decision.resolves ? " · resolved" : "")))
    if (rule) right.append(expand("Rule definition", () => pre(rule)))
    if (openRule && annotate)
      right.append(row(button("Rule lifecycle", () => openRule(id), "tr-link"), annotate(id, undefined, "session")))
    if (within) left.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }
  choose(graph.has(node) ? node : event.sent.find(id => graph.has(id)) ?? ids.find(id => changed.has(id)) ??
    event.matched.find(id => graph.has(id)) ?? ids[0], true)
  return el("div", "tr-split", left, right)
}

export function evidence(event, openQuestions, annotate, openRule) {
  const box = el("div", "tr-stack")
  if (event.event) box.append(panel(heading("Event"), pre(event.event)))
  if (event.prefix?.length) box.append(expand("Evidence window · " + count(event.prefix.length, "event"), () => pre(event.prefix)))
  const artifacts = steps(event, "artifact")
  if (artifacts.length) {
    const list = listBox(artifacts, step => {
      const index = models(event).findIndex(a => a.source === step.rule)
      return expand(step.rule + " · " + count(step.findings?.length ?? 0, "finding"), () => {
        const content = el("div", "tr-stack", pre(step))
        if (index >= 0) content.prepend(button("Inspect questions", () => openQuestions(index, 0), "tr-link"))
        content.append(row(button("Rule lifecycle", () => openRule(step.rule, "artifact"), "tr-link"), annotate(step.rule, undefined, "artifact")))
        return content
      })
    })
    box.append(panel(heading("Artifact checks"), muted("Pass ≤ 0.50 · Violation at or above the rule threshold · Review in between"), list))
  }
  const other = event.steps.filter(s => !["model", "artifact", "assessment"].includes(s.kind))
  if (other.length) box.append(panel(heading("Engine decisions"),
    listBox(other, s => expand([s.kind, s.rule, s.action, s.reason].filter(Boolean).join(" · "), () => pre(s)))))
  if (event.observations?.length) box.append(expand("Impact observations", () => pre(event.observations)))
  if (!box.childElementCount) box.append(empty("No additional evidence available."))
  box.append(expand("All recorded event fields", () => pre(event)))
  return box
}
