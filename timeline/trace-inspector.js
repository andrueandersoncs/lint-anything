import { graphBranches, matchedRules } from "./trace-graph.js"
import { el, format, icon } from "./dom.js"
import { attachmentEvidence, requestPayload } from "./trace-diagnostics.js"
import { deferredSource, delivered } from "./trace-conversations.js"
import {
  button, checkSubject, checkTarget, choice, code, count, empty, expand, grouped, heading, hint, isSession, listBox, muted, pair, panel,
  pre, price, row, score, search, stamp, status, labels
} from "./trace-dom.js"

const ms = n => format(n) + " ms"
const models = e => e.steps.filter(step => step.kind === "model")
const steps = (e, kind) => e.steps.filter(step => step.kind === kind)
const rejected = (p, match) => p != null && (match === .8 ? p <= .2 : 1 - p >= match)
const ruleScore = (p, match) => p >= match ? "Matched" : rejected(p, match) ? "No match" : "Uncertain"
const keyed = items => new Map((items ?? []).map(item => [item.id, item]))
// The graph identifies leaves independently from policy names. Human-facing
// links and annotations use the original name plus its evidence family.
const nodeName = (rules, id) => id === "@project" ? "Project work" : rules.get(id)?.project ?? id
const nodeLabel = (rules, id) => nodeName(rules, id) + (rules.get(id)?.project ? " · Selector" : "")

const questions = {
  Match: "Does the condition match?",
  Compatible: "Can these instructions be followed together?",
  Conflict: "Does this instruction contradict another one?",
  Guard: "Does this event meet the condition?",
  Violation: "Did the agent break the rule?",
  Compliance: "Did the agent follow the rule?",
  Resolved: "Did the agent correct the problem?"
}
const questionTitle = (target, item) => target?.[1] === "Guard" ?
  item.instructions.slice(item.label ? 0 : target[0].length).trim() : questions[target?.[1]] || item.instructions
const outcomes = { pass: "Passed", violation: "Violation", review: "Needs review", inconclusive: "Inconclusive" }
// The engine uses inconclusive as a placeholder while waiting for a check.
// Only a completed judgment can be presented as an inconclusive result.
function checkedBehavior(item) {
  if (item.ended) return "Case closed"
  if (item.missing) return "Missing evidence"
  if (item.resolves) return "Corrected"
  if (item.stage === "prompt") return item.disclosed ? "Sent" : "Matched"
  if (item.stage === "request" && item.verdict === "pass") return "Proposal passed"
  if (item.verdict === "inconclusive" && !item.evaluated)
    return item.evaluated === false ? "No check at this step" : "Skipped or inconclusive"
  return outcomes[item.verdict]
}
const tone = text => ["Passed", "Sent", "Corrected", "Matched"].includes(text) ? "green" :
  ["Violation", "Needs review", "Suppressed", "Uncertain"].includes(text) ? "accent" : ""

function orderedEvents(events) {
  const list = el("ol", "tr-ordered")
  for (const event of events) {
    const result = event.incomplete ? "Incomplete" : event.denied ? "Denied" :
      event.success === true ? "Succeeded" : event.success === false ? "Failed" : ""
    const prefix = event.number ? "Event " + event.number + " · " : ""
    list.append(el("li", "", pair(heading(prefix + (labels[event.kind] ?? event.kind)), result ? status(result) : ""),
      el("p", "tr-text", event.text || event.tool || "Text unavailable"),
      event.signals?.length ? muted("Observed " + event.signals.join(", ")) : ""))
  }
  return list
}

// Only show the events in this exact model input. The full session prefix
// can contain operations deliberately omitted by a rule's evidence scope.
function modelInput(ask) {
  const numbered = ask.state.startsWith("These numbered events")
  if (isSession(ask) && (numbered || ask.state.startsWith("The following ordered events"))) {
    try {
      const input = JSON.parse(ask.state.split("\n")[1])
      const events = numbered ? input.map(({ event, number }) => ({ ...event, number })) : input
      if (Array.isArray(events) && events.length)
        return el("div", "tr-stack", orderedEvents(events), expand("Exact input", () => pre(ask.state)))
    } catch { /* A different input format is still available verbatim. */ }
  }
  return pre(ask.state)
}

function requests(provider, selected) {
  const parts = el("div", "tr-stack")
  for (const [i, r] of provider.requests.entries()) {
    const estimate = r.tokens == null || r.attempts.length !== 1 ? null : r.tokens * (provider.inputTokenPrice ??
      (provider.format === "gemini" && provider.model === "gemini-decision-2" ? 1e-7 : NaN))
    const title = ["Request " + (i + 1), count(r.indices.length, "check"),
      r.tokens == null ? "Usage unknown" : format(r.tokens) + " tokens", price(estimate)].join(" · ")
    const item = expand(title, () => {
      const content = el("div", "tr-stack",
        muted(format(r.bytes) + " bytes · Digest ", code(r.digest)),
        muted("Check numbers in this request"),
        code(r.indices.map(n => n + 1).join(", ")))
      if (r.padding.length) content.append(muted("Padding"), code(r.padding.map(n => n + 1).join(", ")))
      content.append(requestPayload(r))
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

function requestDetails(ask, q, ordinal) {
  const details = el("div", "tr-stack",
    pair(heading("Group " + ordinal + (ask.questions.length ? " · Check " + (q + 1) + " of " + ask.questions.length : "")),
      status(ask.status === "ok" && ask.errors?.some(Boolean) ? "Unanswered checks" : ask.status)),
    muted((ask.started ? stamp(ask.started, true) + " · " : "") + ms(ask.ms)),
    muted("Exact yes score · ", code(ask.scores[q] ?? "Unavailable")))
  if (ask.cascade) details.append(expand("How model scores combine", () => pre(ask.cascade)))
  for (const p of ask.providers ?? []) {
    const j = p.indices.indexOf(q)
    const duplicate = p.duplicates.find(([id]) => id === q)
    const request = p.requests.findIndex(r => r.indices.includes(q))
    const label = p.cached.includes(q) ? "Cached" : duplicate ? "Reused check " + (duplicate[1] + 1) :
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

const usesMatchThreshold = type => type === "Match" || type === "Guard"
function matchResult(ask, value) {
  return Number.isFinite(value) ? ruleScore(value, ask.thresholds?.match ?? .8) : "No score"
}

function questionDetails(entry, annotate, rules, openNode) {
  const { ask, q, b, type, id, target, subject, condition, node } = entry
  const ordinal = b + 1
  const item = ask.questions[q]
  if (!item) return empty("Question unavailable.")
  const rule = rules.get(id)
  const value = ask.scores[q]
  const title = subject || "Model check"
  const result = usesMatchThreshold(type) ? matchResult(ask, value) : ""
  const details = el("div", "tr-stack", pair(heading(title), result ? status(result, tone(result)) : ""))
  const text = condition || (target ? item.instructions.slice(item.label ? 0 : target[0].length).trimStart() : item.instructions)
  if (type) details.append(heading(questions[type]))
  details.append(el("div", "tr-text", text))
  if (type === "Match" && rule?.body) details.append(muted("Instruction under consideration"), el("div", "tr-text", rule.body))
  if (item.mediaCount) details.append(attachmentEvidence(ask, q))
  if (ask.errors?.[q]) details.append(hint(ask.errors[q]))
  else if (["failed", "interrupted", "missing"].includes(ask.status)) details.append(hint("This decision is " + ask.status + "."))
  const { match, verdict } = ask.thresholds ?? { match: .8, verdict: .8 }
  const no = threshold => +(1 - threshold).toPrecision(10)
  const scoring = row("Score for “yes”", code(Number.isFinite(value) ? score(value) : "Unavailable"))
  if (target && Number.isFinite(value)) {
    if (usesMatchThreshold(type)) {
      scoring.append(muted("No match at " + no(match) + " or below · Match at " + match + " or above"))
    } else if (type === "Compatible") scoring.append(muted("Compatibility requires a score of at least " + match + "."))
    else if (type === "Conflict") scoring.append(muted("Compatibility requires a contradiction score of " + no(match) + " or below."))
    else scoring.append(muted("A verdict needs one score ≥ " + verdict + " and its opposite ≤ " + no(verdict) +
      (type === "Resolved" ? ". A correction also requires a confirmed retry." : ".")))
  }
  details.append(scoring)
  const withheld = suppression(node?.reason)
  if (type === "Match" && result === "Matched" && withheld) details.append(hint(withheld))
  const criteria = () => el("dl", "tr-criteria", el("dt", "", "Yes"), el("dd", "", item.criteria.true),
    el("dt", "", "No"), el("dd", "", item.criteria.false))
  if (item.criteria) details.append(target ? expand("Exact question and criteria", () =>
    el("div", "tr-stack", pre(item.instructions), criteria())) : criteria())
  else if (text !== item.instructions) details.append(expand("Exact question", () => pre(item.instructions)))
  details.append(expand("Evidence for this check", () => modelInput(ask)),
    expand("Request details", () => requestDetails(ask, q, ordinal)))
  const actions = row()
  if (node && openNode) actions.append(button("View in matching graph", () => openNode(id), "tr-link"))
  if (annotate) actions.append(annotate(id === "@project" ? undefined : rule?.project ?? id, ordinal + "." + (q + 1),
    rule?.project ? "artifact" : id && id !== "@project" ? "session" : undefined))
  if (actions.childElementCount) details.append(actions)
  return details
}

// Address questions directly while keeping the original batch coordinates
// intact for annotations, graph links, request logs and offline replay.
export function inspector(asks, annotate, start = [0, 0], definitions, { onQuestion, graph, openNode } = {}) {
  if (!asks.length) return empty("No model checks recorded at this event.")
  const rules = keyed(definitions)
  const nodes = keyed(graph)
  const entries = asks.flatMap((ask, b) => {
    if (!ask.questions.length) return [{ ask, b, q: 0, title: ask.source }]
    return ask.questions.map((item, q) => {
      const target = checkTarget(ask, item)
      const type = target?.[1], id = target?.[2]
      const match = type === "Match" && rules.get(id)?.match
      const condition = match && item.instructions.includes(match) && match
      const title = condition || questionTitle(target, item)
      const subject = target ? checkSubject(rules, id) : isSession(ask) ? "" : ask.source
      return { ask, b, q, title, subject, type, id, target, condition, node: nodes.get(id) }
    })
  })
  const detail = panel()
  const list = el("div", "tr-scroll")
  let active = entries.find(e => e.b === start?.[0] && e.q === start?.[1]) ?? entries[0]
  function show(entry) {
    if (entry !== active) onQuestion?.(entry.b, entry.q)
    active = entry
    detail.replaceChildren(entry.ask.questions.length ?
      questionDetails(entry, annotate, rules, openNode) :
      requestDetails(entry.ask, entry.q, entry.b + 1))
  }
  function render(query = "") {
    const filtered = query ? entries.filter(e => e.title.toLowerCase().includes(query) || e.subject?.toLowerCase().includes(query) ||
      e.ask.questions[e.q]?.instructions.toLowerCase().includes(query)) : entries
    if (!filtered.length) {
      list.replaceChildren(empty("No matching checks."))
      detail.replaceChildren()
      return
    }
    show(filtered.includes(active) ? active : filtered[0])
    list.replaceChildren(listBox(filtered, entry => {
      const title = entry.title.length > 120 ? entry.title.slice(0, 117) + "…" : entry.title
      const value = entry.ask.scores[entry.q]
      const label = el("span", "tr-check-label", el("span", "tr-preview", title))
      if (entry.subject) label.append(el("span", "tr-muted", entry.subject))
      const outcome = usesMatchThreshold(entry.type) ? matchResult(entry.ask, value) :
        Number.isFinite(value) ? "P(yes) " + score(value) : "No score"
      const item = button([label, el("span", "tr-check-outcome", outcome)], () => {
        list.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false")
        item.setAttribute("aria-pressed", "true")
        show(entry)
      }, "tr-question", entry === active)
      return item
    }, "", Math.max(30, filtered.indexOf(active) + 1)))
    requestAnimationFrame(() => {
      const selected = list.querySelector('[aria-pressed="true"]')
      if (selected) list.scrollTop = selected.offsetTop - (list.clientHeight - selected.clientHeight) / 2
    })
  }
  render()
  const find = entries.length > 8 ? search("Find a check or rule", render) : heading("Yes/no checks")
  return el("div", "tr-split tr-interrogate", el("section", "tr-stack", find, list), detail)
}

// Keep only ancestors of the selected node and applicable or changed paths
// expanded initially. Every recorded node is directly addressable by ID.
function diagram(rules, graph, selected, choose, labels, all) {
  const container = el("div", "tr-graph")
  const nodes = new Map()
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  svg.setAttribute("aria-hidden", "true")
  container.append(svg)
  for (const { rows } of graphBranches(rules, graph, selected, all)) {
    const branch = el("div", "tr-branch")
    for (const ids of rows) {
      if (!ids) continue
      const strip = el("div", "tr-level")
      for (const id of ids) {
        const rule = rules.get(id)
        const state = labels(id)
        const matched = graph.get(id).applicable === true
        const kind = rule?.project ? "File check" : rule?.criteria ? "Rule" : "Condition"
        const outcome = matched && state !== "Matched" ? "Matched · " + state : state
        const node = button([el("small", "", kind), code(nodeName(rules, id)), el("span", "", outcome)],
          () => choose(id), "tr-node", selected === id)
        node.dataset.state = state
        if (matched) node.classList.add("tr-matched")
        nodes.set(id, node)
        strip.append(node)
      }
      branch.append(strip)
    }
    container.append(branch)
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
        if (graph.get(id).applicable && graph.get(parent).applicable) path.classList.add("tr-matched-path")
        else if (id === selected || parent === selected) path.classList.add("tr-path")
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

// Render the path the engine recorded. Multiple branches can share a check,
// and a skipped condition has no answer even if the same check ran elsewhere.
function branches(steps, checks) {
  const list = el("ul", "tr-branches")
  for (const step of steps) {
    const check = step.result !== "skipped" && checks.get(step.check)
    const result = step.result[0].toUpperCase() + step.result.slice(1)
    const label = el("span", "", step.label)
    const answer = el("span", "tr-row", Number.isFinite(step.score) ? code(score(step.score)) : "",
      status(result, step.result === "unknown" ? "accent" : ""), check ? icon("right") : "")
    const line = check ? button([label, answer], check.show, "tr-step") : el("div", "tr-step", label, answer)
    if (check) check.linked = true
    const item = el("li", "", line)
    item.dataset.result = step.result
    if (step.detail) item.append(muted(step.detail))
    if (step.children?.length) item.append(branches(step.children, checks))
    list.append(item)
  }
  return list
}

function questionsFor(event, id, open, enforcement, condition) {
  const checks = []
  for (const [b, ask] of models(event).entries()) {
    if (!isSession(ask)) continue
    for (const [q, item] of ask.questions.entries()) {
      const target = checkTarget(ask, item)
      if (target?.[2] !== id) continue
      checks.push({ item, title: questionTitle(target, item), guard: target[1] === "Guard",
        score: ask.scores[q], show: () => open(b, q) })
    }
  }
  const byQuestion = new Map(checks.map(c => [c.item.instructions, c]))
  const entry = condition && branches([condition], byQuestion)
  const tree = enforcement?.length && branches(enforcement, byQuestion)
  const render = c => button([el("span", "", c.title), code(score(c.score)),
    el("span", "", icon("right"))], c.show, "tr-check")
  const rows = checks.filter(c => !c.linked && !((entry || tree) && c.guard)).map(render)
  if (entry) rows.unshift(heading("Branch entry"), entry)
  if (tree) rows.push(heading("Enforcement"), tree)
  if (entry || tree) {
    // An earlier-event condition can consider many events and cite just one.
    const others = checks.filter(c => !c.linked && c.guard)
    if (others.length) rows.push(expand("Other condition checks (" + others.length + ")", () => listBox(others, render)))
  }
  return rows
}

function selectorDetails(event, name, openQuestions) {
  const run = steps(event, "selector").find(step => step.rule === name)
  const result = steps(event, "artifact").find(step => step.rule === name)
  if (event.replay && !result) return muted("No recorded items available for this comparison. No selector was run.")
  if (!result && !run) return muted(event.followUp ?
    "No recheck recorded. Only pending checks with the original version can run again." : "No selector execution recorded.")
  const box = el("div", "tr-stack")
  if (event.replay) box.append(muted(result.reused ?
    "Retained the original result on the same items. No selector was run." :
    "Replayed on recorded items. No selector was run."))
  if (run && run.status !== "ok") box.append(hint("Selector " + run.status))
  if (result?.findings?.length) {
    const asks = models(event)
    // Each project judgment has one question per selected item in order.
    // Only link to unambiguous batches, including for rules named "session".
    const batches = asks.map((ask, i) => ask.source === name && ask.questions.length === result.findings.length ? i : -1)
      .filter(i => i >= 0)
    const list = listBox(result.findings, (finding, i) => {
      const location = finding.path ? finding.path + (finding.lines ? " · " + finding.lines.join("–") : "") : finding.item
      const title = outcomes[finding.verdict]
      const action = batches.length === 1 ? button([location, icon("right")],
        () => openQuestions(batches[0], i), "tr-link") : el("span", "", location)
      return el("div", "tr-record", pair(action, status(title, tone(title))), finding.reason ? muted(finding.reason) : "")
    }, "")
    box.append(heading("Items checked"), list)
  } else if (run?.status === "ok") box.append(muted(run.count ? "No findings recorded." : "The selector returned no items."))
  box.append(expand("Selector and findings", () => el("div", "tr-stack",
    result ? muted("Pass ≤ 0.50 · Violation ≥ " + result.threshold + " · Review in between") : "", pre({ run, result }))))
  return box
}

function suppression(reason) {
  switch (reason) {
    case "Explicit rule conflict": return "Two conflicting rules matched. The hook withheld both."
    case "Compatibility unconfirmed": return "The model could not confirm that all matching instructions can be followed together."
    case "Parent instruction suppressed": return "A parent instruction was withheld and no alternative path was confirmed."
  }
}

function explanation(g, rule, reason, event) {
  if (g.retained) return "This case still holds from event " + g.retained + "."
  if (rule?.context && (g.source === "pruned" || g.source === "unavailable" || g.reason === "Ambiguous reply"))
    return g.reason + "."
  if (rule?.context && rule.match === "_" && g.applicable)
    return "Every explicit alternative under this parent was ruled out."
  if (g.source === "unavailable") return "Missing session evidence prevented this check."
  if (g.source === "pruned") return "Every parent path was excluded, so the model skipped this question."
  const withheld = suppression(reason)
  if (withheld) return withheld
  if (g.source === "inherited") {
    if (!rule?.parents?.length) return "This check runs directly at the end of the turn."
    return g.applicable ? "The check inherits any confirmed parent match. It runs once even if several paths match." :
      "No parent match was confirmed, so the selector stayed idle."
  }
  switch (reason) {
    case "Guidance included":
      if (event.replay) return "The proposed response would include this instruction."
      if (event.skipped) return "Guidance was prepared but withheld. " + event.skipped + "."
      if (!delivered(event)?.includes(rule?.body)) return "Guidance was prepared. The recorded response does not show it being sent."
      return "The hook included this instruction in its response."
    case "Already sent": return "The hook already sent this instruction earlier in the conversation."
    case "Guidance budget": return "This instruction matched but did not fit the available context budget."
    case "Incomplete evidence": return "Incomplete evidence prevented a verdict."
    case "Intervention takes precedence": return "The hook requested a correction and withheld further guidance."
    case "Awaiting a context channel": return "Guidance is waiting for an opportunity to reach the agent."
    case "Host cannot deliver guidance here": return "The agent cannot receive guidance at this point."
    case "No answer": return "No model answer was available."
    case "Uncertain match": return "The score was too low to confirm a match and too high to rule it out."
    case "Excluded by score": return "The model rejected this condition."
    case "Routing condition met": return ""
    default: return reason
  }
}

function evidenceChange(older, event) {
  const before = older.prefix ?? (older.event ? [older.event] : [])
  const after = event.prefix ?? (event.event ? [event.event] : [])
  let shared = 0
  while (shared < Math.min(before.length, after.length) &&
    JSON.stringify(before[shared]) === JSON.stringify(after[shared])) shared++
  if (shared === before.length && shared === after.length) return ""
  return el("div", "tr-stack",
    shared < before.length ? el("div", "", heading("Previous evidence"), orderedEvents(before.slice(shared))) : "",
    shared < after.length ? el("div", "", heading("New evidence"), orderedEvents(after.slice(shared))) : "")
}

export function graphView({ event, prior, records, node, allRules, onScope, onSelect, annotate, openQuestions, openRule, jump }) {
  const match = event.thresholds?.match ?? .8
  const graph = keyed(event.graph)
  const rules = keyed(event.rules)
  const decisions = keyed(event.decisions)
  if (!graph.size) return empty("No assessment recorded for this step.")
  // Only the end of a turn includes selector checks. Tools and prompts in
  // between do not imply that those rules were removed and added again.
  const last = prior.findLast(e => e.graph?.length)
  const lastStop = event.kind === "stop" ? prior.findLast(e => e.kind === "stop" && e.graph?.length) : undefined
  const preceding = id => id.startsWith("@") ? lastStop : last
  const sources = [...new Set([last, lastStop].filter(Boolean))]
  const baseline = field => keyed(sources.flatMap(e => (e[field] ?? []).filter(r => preceding(r.id) === e)))
  const previous = baseline("graph")
  const oldRules = baseline("rules")
  const oldDecisions = baseline("decisions")
  const reasons = new Map(steps(event, "disclosure").map(s => [s.rule, s.reason]))
  const changed = new Set()
  const differences = new Map()
  const state = (id, current = event, g = graph.get(id)) => {
    if (g.retained && !g.applicable) return "In context"
    if (g.source === "pruned") return "Pruned"
    if (g.source === "unavailable") return "Missing evidence"
    if (g.reason === "Parent instruction suppressed") return "Suppressed"
    const decision = (current === event ? decisions : oldDecisions).get(id)
    if ((current === event ? rules : oldRules).get(id)?.project) {
      if (g.applicable === false) return "No match"
      if (!g.applicable) return "Uncertain"
      if (current.replay && current.unknownProjects?.includes(decision?.project)) return "Verdict unknown"
      if (decision?.resolves) return "Corrected"
      if (decision?.verdict === "pass") return "Passed"
      if (decision?.verdict === "violation") return "Violation"
      return current.kind === "stop" ? "Inconclusive" : "Eligible"
    }
    if (id === "@project") return g.applicable == null ? "Uncertain" : g.applicable ? "Matched" : "No match"
    if (g.reason === "Explicit rule conflict" || g.reason === "Compatibility unconfirmed") return "Suppressed"
    if (g.applicable === false) return "No match"
    if (g.applicable !== true) return "Uncertain"
    if (current.sent.includes(id)) return current.replay ? "Would send" :
      delivered(current)?.includes((current === event ? rules : oldRules).get(id)?.body) ? "Sent" : "Unconfirmed"
    if (current.skipped && g.reason === "Guidance included") return "Withheld"
    if (current.matched.includes(id)) return g.reason === "Already sent" ? "Already sent" : "Withheld"
    return "Matched"
  }
  if (last) {
    for (const [id, g] of graph) {
      const older = preceding(id)
      if (!older) continue
      const old = previous.get(id)
      const project = rules.get(id)?.project
      const details = []
      const diff = (label, a, b, format = value => value ?? "—") => {
        if (a !== b) details.push(label + " " + format(a) + " → " + format(b))
      }
      if (!old) details.push("Absent from the previous assessment")
      else {
        diff("Status", state(id, older, old), state(id))
        diff("Match", old.score, g.score)
        diff("Compatibility", old.compatible, g.compatible)
        diff("Reason", old.reason, g.reason)
        const last = oldDecisions.get(id), now = decisions.get(id)
        diff("Verdict", last?.verdict, now?.verdict)
        diff("Correction verified", !!last?.resolves, !!now?.resolves, v => v ? "yes" : "no")
        const blocked = e => (project ? e.artifactInterventions : e.interventions)?.includes(project ?? id) ?? false
        diff("Intervention", blocked(older), blocked(event), v => v ? "yes" : "no")
        if (project && event.artifactVersions?.[project] !== older.artifactVersions?.[project])
          details.push("Project check revised")
        if (event.versions?.[id] !== older.versions?.[id]) details.push("Rule or parent revised")
      }
      if (details.length) {
        differences.set(id, details)
        changed.add(id)
      }
    }
  }
  const removed = Array.from(previous.keys()).filter(id => !graph.has(id))
  const left = el("section", "tr-stack")
  const right = panel()
  const matches = matchedRules(event)
  let showAll = !matches.length || !!allRules
  const ids = Array.from(graph.keys()).sort((a,b) =>
    Number(graph.get(b).applicable === true) - Number(graph.get(a).applicable === true))
  const picker = choice("Select a condition or rule", ids.map(id => [id, checkSubject(rules, id) + " · " + state(id)]), node, choose)
  function choose(id, initial = false) {
    const within = left.contains(document.activeElement)
    node = id
    onSelect?.(id, initial)
    const g = graph.get(id)
    const rule = rules.get(id)
    const decision = decisions.get(id)
    const project = rule?.project
    const version = event.versions?.[id]
    const policy = project && event.artifactVersions?.[project]
    const disclosure = reasons.get(id)
    picker.value = id
    const title = heading(matches.length === 1 ? "1 rule matched" : format(matches.length) + " rules matched")
    const tree = diagram(rules, graph, id, choose, state, showAll)
    const controls = row(title)
    if (matches.length && (showAll || tree.querySelectorAll("button").length < ids.length)) {
      controls.append(button(showAll ? "Matching paths" : "All rules", () => {
        showAll = !showAll
        onScope?.(showAll)
        choose(!showAll && !g.applicable ? matches[0].id : id)
      }, "tr-link"))
    }
    left.replaceChildren(pair(controls, picker), tree)
    const outcome = state(id)
    const summary = el("div", "tr-stack")
    const answers = el("div", "tr-stack")
    const later = g.reason === "Awaiting a context channel" && records?.find(e =>
      e.kind === "resume" && e.sent.includes(id) && delivered(e)?.includes(rule.body) &&
      deferredSource(records, e, id) === event)
    const why = later ? "The hook sent this guidance when the agent resumed." : explanation(g, rule, g.reason ?? disclosure, event)
    if (rule?.match) summary.append(el("p", "tr-text", rule.match))
    if (why) summary.append(muted(why))
    if (Number.isFinite(g.compatible) && steps(event, "compatibility").some(s => s.reused))
      summary.append(muted("Reused the compatibility review for these rule versions."))
    if (later) summary.append(button("View delivery", () => jump(later.id, id, undefined, "session", "response"), "tr-link"))
    if (rule?.parents?.length) summary.append(row(muted("Parent paths"), ...rule.parents.map(p =>
      graph.has(p) ? button(nodeName(rules, p) + " · " + state(p), () => choose(p), "tr-link") :
        muted(nodeName(rules, p) + " · unavailable"))))
    if (g.source === "reused") {
      const source = prior.findLast(e => e.graph?.some(prev => prev.id === id && prev.source === "asked"))
      let original
      if (source && source.versions?.[id] === version && source.graph.some(prev => prev.id === id && prev.score === g.score)) {
        for (const [b, ask] of models(source).entries()) {
          if (!isSession(ask)) continue
          const q = ask.questions.findIndex(item => (item.label ?? item.instructions).startsWith("Match [" + id + "]"))
          if (q >= 0) {
            original = (b + 1) + "." + (q + 1)
            break
          }
        }
      }
      if (original) answers.append(button(["Reused match score " + score(g.score), icon("right")],
        () => jump(source.id, id, original), "tr-link"))
      else answers.append(muted("Reused match score " + score(g.score) + ". Original question unavailable."))
    }
    if (rule?.body) summary.append(event.sent.includes(id) ? el("div", "tr-instruction", rule.body) :
      el("div", "tr-stack", heading("Instruction"), el("p", "tr-text", rule.body)))
    const checks = questionsFor(event, id, openQuestions, g.enforcement, g.condition)
    if (checks.length) answers.append(el("div", "tr-checks", ...checks))
    if (project && g.applicable) answers.append(selectorDetails(event, project, openQuestions))
    else if (decision?.applicable && !project && event.kind !== "prompt" &&
      (!g.enforcement?.length || g.enforcement[0].result === "yes")) {
      const observed = event.observations?.find(o => o.rule === id && !o.ended)
      const verdict = checkedBehavior(observed ?? { ...decision, stage: event.kind })
      if (verdict) summary.append(row("Agent behavior", status(verdict, tone(verdict))))
    }
    right.replaceChildren(pair(heading(checkSubject(rules, id)), status(outcome, tone(outcome))),
      el("div", "tr-rule-content", summary, answers.childElementCount ? answers : ""))
    if (rule) right.append(expand("Rule definition and scoring details", () => el("div", "tr-stack",
      muted("Match ≥ " + match + " · Reject ≤ " + +(1 - match).toPrecision(10) + " · Otherwise uncertain"),
      pre({ rule, match: g, version, checkVersion: policy }))))
    if (openRule && annotate && id !== "@project") {
      const family = project ? "artifact" : "session"
      right.append(row(button("View rule history", () => openRule(project ?? id, family), "tr-link"),
        annotate(project ?? id, undefined, family)))
    }
    if (within) left.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }
  const checks = event.decisions ?? []
  const preferred = checks.find(d => d.verdict === "violation" || d.resolves) ??
    checks.find(d => d.project && d.applicable && rules.get(d.id)?.parents?.length > 1) ??
    checks.find(d => d.applicable)
  choose([node, ...event.sent, preferred?.id, ...event.matched].find(id => graph.has(id)) ??
    matches[0]?.id ?? ids.find(id => changed.has(id)) ?? ids[0], true)
  const content = el("div", "tr-stack tr-rule-graph", left, right)
  if (changed.size || removed.length) content.append(expand("What changed since the previous decision?", () => {
    const groups = el("div", "tr-stack")
    for (const older of sources) {
      const fromHere = id => preceding(id) === older
      const changes = [...changed].filter(fromHere)
      const absent = removed.filter(fromHere)
      if (!changes.length && !absent.length) continue
      if (sources.length > 1) groups.append(heading(older === lastStop ?
        "Since the previous end-of-turn check" : "Since the previous decision"))
      groups.append(evidenceChange(older, event), ...changes.map(key =>
        el("div", "tr-record", button([code(nodeLabel(rules, key)), ...differences.get(key).map(text => muted(text))],
          () => choose(key), "tr-card"),
          previous.has(key) && records && !event.replay ?
            button("Inspect previous decision", () => jump(older.id, key), "tr-link") : "")),
        ...absent.map(key => muted(nodeLabel(oldRules, key) + " · absent from this assessment")))
    }
    return groups
  }))
  return content
}

const learningOutcomes = {
  "lead issued": "Ready to collect evidence", "needs review": "Needs review",
  "replay passed": "Replay passed", exception: "Exception found", duplicate: "Already recorded",
  conflict: "Conflicting feedback", overlap: "Related rule found", rejected: "Rejected",
  recorded: "Evidence recorded", support: "Evidence recorded", retired: "Retired",
  optimized: "Updated", activated: "Activated", expired: "Expired"
}

function learningEvidence(steps, openRule) {
  const rules = grouped(steps, step => step.rule)
  return listBox([...rules], ([id, events]) => {
    const last = events.at(-1)
    const outcome = learningOutcomes[last.action]
    const proposal = events.find(e => e.principle)
    const title = id ? button([id, icon("right")], () => openRule(id, last.family), "tr-link") : heading("Review")
    const section = panel(pair(title, outcome ? status(outcome, last.action === "activated" ? "green" : "") : ""))
    if (proposal) {
      section.append(el("p", "tr-text", proposal.principle))
      if (proposal.when || proposal.scope) section.append(muted("Scope"), proposal.when || proposal.scope)
      if (proposal.rationale) section.append(el("p", "tr-text", proposal.rationale))
    }
    for (const step of events) {
      if (step.action === "recorded" && typeof step.observation === "string" && step.observation.trim() &&
          (step.passageKind === "request" || step.passageKind === "comment")) {
        const source = step.passageKind === "comment" ? "Annotation comment" : "Human request"
        const number = Number.isInteger(step.passageNumber) && step.passageNumber > 0 ? " " + step.passageNumber : ""
        section.append(heading(source + number), el("p", "tr-text", step.observation))
        const selections = Array.isArray(step.selections) ? step.selections.filter(s => typeof s === "string" && s.trim()) : []
        if (selections.length) section.append(expand(
          selections.length === 1 ? "Selected assistant passage" : "Selected assistant passages",
          () => el("div", "tr-stack", ...selections.map(text => el("blockquote", "tr-text", text)))))
      } else if (step.observation || step.scope && !step.principle) section.append(heading(learningOutcomes[step.action] ?? "Evidence"),
        el("p", "tr-text", step.observation || step.scope))
      if (step.reason) section.append(hint(step.reason))
    }
    if (last.direct != null) section.append(muted(last.direct ?
      "A standing instruction from a live session can proceed to verification." :
      "Requires independent support from at least two sessions."))
    if (last.support != null) section.append(muted(count(last.support, last.family === "artifact" ? "supporting session" : "evidence record")))
    if (last.ready) section.append("Ready for verification")
    section.append(expand("Recorded steps", () => pre(events)))
    return section
  })
}

export function evidence(event, openQuestions, annotate, openRule, records, jump) {
  const box = el("div", "tr-stack tr-rule-graph")
  const rules = keyed(event.rules)
  const lifecycle = steps(event, "lifecycle")
  if (lifecycle.length) box.append(learningEvidence(lifecycle, openRule))
  if (event.observations?.length) box.append(panel(heading("Agent actions and replies"),
    listBox(event.observations, observation => {
      const name = observation.rule
      const source = deferredSource(records, event, name)
      const outcome = event.kind === "resume" && observation.disclosed ? "Guidance sent" : checkedBehavior(observation)
      return expand(pair(heading(name), status(outcome, tone(outcome))), () => el("div", "tr-stack",
        el("p", "tr-text", rules.get(name)?.body ?? ""),
        source ? button("Why this rule matched", () => jump(source.id, name), "tr-link") :
          event.kind === "resume" ? muted("The originating decision is unavailable.") : "",
        el("div", "tr-checks", ...questionsFor(event, name, openQuestions)),
        row(button("View rule history", () => openRule(name, "session"), "tr-link"), annotate(name, undefined, "session"))))
    })))
  const artifacts = steps(event, "artifact")
  if (artifacts.length) {
    const list = listBox(artifacts, step => {
      const findings = step.findings ?? []
      const outcome = findings.some(f => f.verdict === "violation") ? "Violation" :
        findings.some(f => f.verdict === "review") ? "Needs review" :
        !findings.length || findings.some(f => f.verdict !== "pass") ? "Inconclusive" : "Passed"
      return expand(pair(heading(step.rule), status(outcome, tone(outcome))), () =>
        el("div", "tr-stack", selectorDetails(event, step.rule, openQuestions),
          row(button("View rule history", () => openRule(step.rule, "artifact"), "tr-link"),
            annotate(step.rule, undefined, "artifact"))))
    })
    box.append(panel(heading("Project checks"), list))
  }
  if (event.prefix?.length) box.append(expand("Ordered evidence available to the hook", () => orderedEvents(event.prefix)))
  for (const step of steps(event, "experience")) {
    const arm = {observe:"Observing", control:"Advice withheld", trial:"Testing advice",
      active:"Active advice", suspended:"Advice suspended"}[step.arm]
    const outcome = {direct:"Value obtained on first attempt", recovery:"Value obtained after retry",
      retry:"Value obtained after retry, reason unknown", miss:"No matching value", other:"Unconfirmed recovery"}[step.outcome]
    box.append(panel(heading("Learning from recoveries"),
      muted([step.node,arm,step.stage].filter(Boolean).join(" · ")),
      outcome ? el("p","tr-text",outcome+" · "+step.calls+" tool calls") : ""))
  }
  const learning = steps(event, "detector")
  if (learning.length) box.append(expand("Learning decisions", () =>
    listBox(learning, graph => {
      const title = graph.name.replaceAll("-", " ") + (graph.index ? " " + graph.index : "")
      return expand(title, () => listBox(graph.nodes, node => {
        const outcome = node.source === "pruned" ? "Skipped" : node.applicable == null ? "Uncertain" :
          node.applicable ? "Matched" : "No match"
        return expand(pair(heading(node.id), status(outcome, tone(outcome))), () =>
          el("div", "tr-stack", node.match ? el("p", "", node.match) : "",
            node.parents?.length ? muted("Parent conditions · " + node.parents.join(" or ")) : "",
            node.when ? pre(node.when) : "",
            node.when && graph.facts?.length ? muted("Observed · " + graph.facts.join(", ")) : "",
            node.score == null ? "" : muted("Decision model score · " + score(node.score)),
            muted("Graph version · " + graph.version)))
      }))
    })))
  // The outgoing adapter payload already has its own Hook response tab.
  const other = event.steps.filter(s => !["experience", "detector", "model", "artifact", "assessment", "lifecycle", "host"].includes(s.kind))
  if (other.length) box.append(expand("Other processing steps", () =>
    listBox(other, s => expand([s.kind, s.rule, s.action, s.reason].filter(Boolean).join(" · "), () => pre(s)))))
  if (event.observations?.length) box.append(expand("Impact observations", () => pre(event.observations)))
  if (!box.childElementCount) box.append(empty("No additional evidence available."))
  box.append(expand("All recorded event fields", () => pre(event)))
  return box
}
