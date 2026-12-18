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

function version(row, samples, open) {
  const heading = el("summary", "", icon("right"),
    el("span", "rule-version", el("code", "", row.rule), el("code", "", row.version)),
    stat("Guidance sent", fraction(row.disclosed, row.applicable)),
    stat("Initial compliance", fraction(row.passed, row.conclusive)),
    stat("Verified corrections", fraction(successes(row), row.interventions)),
    stat("Repeated feedback", format(row.repeats)))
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
  return el("details", "session-version", heading, details)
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
  const sum = field => rows.reduce((total, row) => total + row[field], 0)
  const heading = el("div", "tools", el("h2", "", container.getAttribute("aria-label"),
    el("span", "count", format(new Set(rows.map(row => row.rule)).size))))
  container.append(heading)
  if (!rows.length) {
    container.append(el("p", "empty", "No session activity in this period."))
    return
  }
  container.append(el("div", "observed",
    stat("Learned", format(sum("learned")), open, "learned"),
    stat("Applicable", format(sum("applicable")), open, "matched"),
    stat("Guidance sent", format(sum("disclosed")), open, "sent"),
    stat("Initial compliance", fraction(sum("passed"), sum("conclusive")), open, "conclusive"),
    stat("Verified corrections", fraction(sum("intercepted") + sum("corrected"), sum("interventions")), open, "corrections"),
    stat("Repeated feedback", format(sum("repeats")), open, "repeats")))
  const list = el("div", "session-list")
  const samples = new Map()
  for (const sample of sessions.samples) {
    if (period !== "total" && sample.day < start) continue
    const key = sample.rule + ":" + sample.version
    if (!samples.has(key)) samples.set(key, [])
    samples.get(key).push(sample)
  }
  function show(query) {
    const visible = rows.filter(row => (row.rule + " " + row.version).toLowerCase().includes(query))
    list.replaceChildren(...visible.map(row => version(row, samples.get(row.rule + ":" + row.version) ?? [], open)))
    if (!visible.length) list.append(el("p", "empty", "No matching rules."))
  }
  if (rows.length > 5) {
    const search = el("input", "")
    search.type = "search"
    search.placeholder = "Search by rule or version"
    search.setAttribute("aria-label", search.placeholder)
    search.oninput = () => show(search.value.trim().toLowerCase())
    heading.append(el("div", "search", icon("search"), search))
  }
  container.append(list)
  show("")
}
