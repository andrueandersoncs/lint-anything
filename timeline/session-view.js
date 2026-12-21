import { el, format, date, icon } from "./dom.js"

const fraction = (n, d) => d ? format(n) + " / " + format(d) : "—"
const count = (n, noun) => format(n) + " " + noun + (n === 1 ? "" : "s")
const successes = row => row.intercepted + row.corrected
function stat(label, value, open, metric) {
  const item = el(open ? "button" : "div", "", el("span", "", label), el("strong", "", value))
  if (open) {
    item.title = "Browse retained decisions"
    item.onclick = () => open({ metric })
  }
  return item
}

function trace(sample, open) {
  const labels = {
    request: { draft: "Draft PR proposed", ready: "Ready PR proposed", publish: "Mark PR ready",
      edit: "Edit proposed", read: "Read proposed", operation: "Tool request" },
    result: { draft: "Draft PR created", ready: "Ready PR created", publish: "PR marked ready",
      edit: "File edited", read: "File read", operation: "Tool result" },
    stop: { response: "Turn end" }
  }
  function event(label, reference, metric) {
    const [stage, fact, id] = reference.split(":")
    const description = labels[stage]?.[fact]
    if (!id || typeof description !== "string") return el("span", "", label + " · Detail unavailable")
    const content = el(open ? "button" : "span", "", label + " · " + description, el("code", "", id.slice(0, 8)))
    if (open) content.onclick = () => open({ metric, delivery: id, rule: sample.rule, version: sample.version })
    return content
  }
  const row = el("li", sample.correction ? "resolved" : "", el("time", "", date(Date.parse(sample.day))),
    event("Breach", sample.breach, "violations"))
  if (sample.intervention) {
    row.append(event(sample.intervention.startsWith("request:") ? "Intercepted" : "Correction requested", sample.intervention, "interventions"),
      sample.correction ? event("Pass", sample.correction, "corrections") : el("span", "", "No verified correction"))
  } else row.append(el("span", "", "No intervention recorded"))
  return row
}


function total(rows) {
  const sum = key => rows.reduce((n, row) => n + row[key], 0)
  return {
    learned: sum("learned"),
    applicable: sum("applicable"),
    disclosed: sum("disclosed"),
    passed: sum("passed"),
    conclusive: sum("conclusive"),
    pending: sum("pending"),
    uncertain: sum("uncertain"),
    missing: sum("missing"),
    interventions: sum("interventions"),
    intercepted: sum("intercepted"),
    corrected: sum("corrected"),
    repeats: sum("repeats")
  }
}

// First outcomes partition applicable opportunities. A later breach cannot
// turn an initial pass into a failure or count the same opportunity twice.
export function outcomes(row) {
  return [
    ["passed", "passed", row.passed],
    ["failed", "failed", row.conclusive - row.passed],
    ["pending", "pending", row.pending],
    ["uncertain", "uncertain", row.uncertain],
    ["missing", "missing evidence", row.missing]
  ].filter(([, , n]) => n > 0)
}

export function byRule(rows) {
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row.rule)) groups.set(row.rule, [])
    groups.get(row.rule).push(row)
  }
  return Array.from(groups, ([rule, versions]) => ({ rule, versions, ...total(versions) }))
}

function observation(row, samples, open) {
  const details = el("div", "observation",
    el("p", "", format(row.applicable) + " applicable · " + format(row.disclosed) + " sent · " +
      (row.receipts ? fraction(row.delivered, row.receipts) + " delivered among reported receipts" : "Delivery receipts unavailable")),
    el("p", "", format(row.conclusive) + " conclusive · " + format(row.pending) + " pending · " +
      format(row.uncertain) + " uncertain · " + format(row.missing) + " with missing evidence"),
    el("p", "", count(row.violations, "violation") + " · " + count(row.interventions, "intervention") + " · " +
      format(row.intercepted) + " intercepted and resolved · " + format(row.corrected) + " corrected afterward · " +
      format(row.interventions - successes(row)) + " unresolved"))
  if (row.learned) details.prepend(el("p", "live-lesson", "First verified from live feedback"))
  function evidence(title, noun, total, matches) {
    if (!total) return
    const examples = samples.filter(matches)
    details.append(el("h3", "", title))
    if (examples.length) details.append(el("ul", "", ...examples.map(sample => trace(sample, open))))
    if (total > examples.length)
      details.append(el("p", "", "Detail unavailable for " + count(total - examples.length, noun) + "."))
  }
  evidence("Recent verified corrections", "correction", successes(row), item => item.correction)
  evidence("Unresolved interventions", "intervention", row.interventions - successes(row),
    item => item.intervention && !item.correction)
  evidence("Violations without intervention", "violation", row.violations - row.interventions, item => !item.intervention)
  if (!row.violations) details.append(el("p", "", "No violations to inspect."))
  if (open) {
    const link = el("button", "trace-inspect", "Inspect decision traces", icon("right"))
    link.onclick = () => open({ rule: row.rule, version: row.version })
    details.append(link)
  }

  return details
}

const columns = ["Rule", "Guidance sent", "First checks", "Verified corrections", "Repeated feedback"]
function summary(row, title) {
  const results = el("span", "check-results")
  for (const [key, label, n] of outcomes(row)) results.append(el("span", "check-key " + key, format(n) + " " + label))
  if (!results.childElementCount) results.append("—")
  const items = [fraction(row.disclosed, row.applicable), results, fraction(successes(row), row.interventions), format(row.repeats)]
  return el("summary", "impact-grid", el("span", "rule-title", icon("right"), title),
    ...items.map((value, i) => el("span", "impact-cell", el("span", "cell-label", columns[i + 1]), value)))
}

function group(row, samples, open) {
  const revisions = row.versions
  const title = el("span", "", el("code", "", row.rule))
  if (revisions.length > 1) title.append(el("span", "revision-count", count(revisions.length, "version")))
  const rule = el("details", "session-rule", summary(row, title))
  for (const version of revisions) {
    const id = el("span", "version-id", "Version ", el("code", "", version.version))
    const detail = observation(version, samples.get(row.rule + ":" + version.version) ?? [], open)
    if (revisions.length === 1) {
      detail.prepend(id)
      rule.append(detail)
    } else {
      rule.append(el("details", "session-version", summary(version, id), detail))
    }
  }
  return rule
}

export function showSessions(container, sessions, period, start, open) {
  container.hidden = sessions?.versions.total.length === 0
  container.replaceChildren()
  if (container.hidden) return
  if (!sessions) {
    container.append(el("p", "unavailable", "Session metrics unavailable. Check this checkout’s local cache."))
    return
  }
  const rows = sessions.versions[period]

  const groups = byRule(rows)
  const heading = el("div", "tools", el("h2", "", container.getAttribute("aria-label"),
    el("span", "count", format(groups.length))))
  container.append(heading)
  if (!rows.length) {
    container.append(el("p", "empty", "No session activity in this period."))
    return
  }
  const totals = total(rows)
  container.append(el("div", "observed",
    stat("Learned", format(totals.learned), open, "learned"),
    stat("Applicable", format(totals.applicable), open, "matched"),
    stat("Guidance sent", format(totals.disclosed), open, "sent"),
    stat("Initial compliance", fraction(totals.passed, totals.conclusive), open, "conclusive"),
    stat("Verified corrections", fraction(successes(totals), totals.interventions), open, "corrections"),
    stat("Repeated feedback", format(totals.repeats), open, "repeats")))
  const list = el("div", "session-list")
  const tableHead = el("div", "impact-grid impact-head", ...columns.map(name => el("span", "", name)))
  tableHead.setAttribute("aria-hidden", "true")
  const samples = new Map()
  for (const sample of sessions.samples) {
    if (period !== "total" && sample.day < start) continue
    const key = sample.rule + ":" + sample.version
    if (!samples.has(key)) samples.set(key, [])
    samples.get(key).push(sample)
  }

  const search = el("input", "")
  search.type = "search"
  search.placeholder = "Search by rule or version"
  search.setAttribute("aria-label", search.placeholder)
  search.oninput = show
  if (rows.length > 5) heading.append(el("div", "search", icon("search"), search))
  let active = ""
  const choices = new Map()
  function show() {
    const query = search.value.trim().toLowerCase()
    for (const [key, button] of choices) button.setAttribute("aria-pressed", String(key === active))
    list.replaceChildren(tableHead)
    for (const row of groups) {
      if (active && !outcomes(row).some(([key]) => key === active)) continue
      const item = group(row, samples, open)
      if (query && !row.rule.toLowerCase().includes(query)) {
        const matches = row.versions.map(r => r.version.toLowerCase().includes(query))
        if (!matches.some(Boolean)) continue
        item.open = true
        item.querySelectorAll(".session-version").forEach((version, i) => { version.open = matches[i] })
      }
      list.append(item)
    }
    if (list.childElementCount === 1) list.replaceChildren(el("p", "empty", "No matching rules."))
    list.scrollTop = 0
  }
  if (totals.applicable) {
    const track = el("div", "check-track")
    track.setAttribute("aria-hidden", "true")
    const legend = el("div", "check-options", el("strong", "", "First checks"))
    legend.setAttribute("role", "group")
    legend.setAttribute("aria-label", "Filter rules by first check outcome")
    for (const [key, label, n] of outcomes(totals)) {
      const segment = el("span", key)
      segment.style.flexGrow = n
      track.append(segment)
      const button = el("button", "check-key " + key, format(n) + " " + label)
      button.title = "Filter rules by first check outcome"
      button.onclick = () => { active = active === key ? "" : key; show() }
      choices.set(key, button)
      legend.append(button)
    }
    container.append(el("div", "check-breakdown", legend, track))
  }
  container.append(list)
  show()
}
