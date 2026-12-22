import { el, format, date, icon } from "./dom.js"

const count = (n, noun) => format(n) + " " + noun + (n === 1 ? "" : "s")
const successes = row => row.intercepted + row.corrected
function stat(label, value, open, metric) {
  const item = el(open ? "button" : "div", "", el("span", "", label), el("strong", "", value))
  if (open) {
    item.title = "Inspect saved decisions"
    item.onclick = () => open({ metric })
  }
  return item
}

function total(rows) {
  const sum = key => rows.reduce((n, row) => n + row[key], 0)
  return {
    learned: sum("learned"),
    applicable: sum("applicable"),
    disclosed: sum("disclosed"),
    passed: sum("passed"),
    conclusive: sum("conclusive"),
    proposals: sum("proposals"),
    pending: sum("pending"),
    unevaluated: sum("unevaluated"),
    inconclusive: sum("inconclusive"),
    uncertain: sum("uncertain"),
    missing: sum("missing"),
    violations: sum("violations"),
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
    ["proposals", row.proposals === 1 ? "proposal passed" : "proposals passed", row.proposals],
    ["pending", "pending", row.pending],
    ["unevaluated", "not checked", row.unevaluated],
    ["inconclusive", "inconclusive", row.inconclusive],
    ["missing", "missing evidence", row.missing],
    ["uncertain", "unknown (older data)", row.uncertain]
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

export const times = n => n === 1 ? "once" : n === 2 ? "twice" : format(n) + " times"
const of = (n, d) => format(n) + " of " + format(d)

// Use only what the saved event category establishes. A later pass can
// verify the same obligation without revealing the agent’s actual words.
const events = {
  request: {
    draft: "Your agent proposed opening a draft pull request.",
    ready: "Your agent proposed opening a pull request ready for review.",
    publish: "Your agent proposed marking a pull request ready for review.",
    edit: "Your agent proposed editing a file.", read: "Your agent proposed reading a file.",
    operation: "Your agent proposed using a tool."
  },
  result: {
    draft: "Your agent opened a draft pull request.",
    ready: "Your agent opened a pull request ready for review.",
    publish: "Your agent marked a pull request ready for review.",
    edit: "Your agent edited a file.", read: "Your agent read a file."
  }
}
function describe(reference, pass) {
  const [stage, fact] = reference.split(":")
  const event = events[stage]?.[fact]
  if (typeof event === "string") return event
  if (stage === "stop") return pass ? "The agent’s next response passed the check." :
    "The agent finished its response without meeting the rule."
  return pass ? "A later check confirmed the agent met the rule." : "The agent’s work didn’t meet the rule."
}

function example(sample, open, index) {
  const { intervention, correction } = sample
  const details = el("details", "technical", el("summary", "", index ? "Case " + index + " details" : "Event details"))
  details.append(el("time", "", date(Date.parse(sample.day))))
  function event(label, reference, metric) {
    const id = reference.split(":")[2]
    const link = el(open && id ? "button" : "span", "", label, el("code", "", reference))
    if (open && id) link.onclick = () => open({ metric, delivery: id, rule: sample.rule, version: sample.version })
    details.append(link)
  }
  event("Violation", sample.breach, "violations")
  if (intervention) event("Intervention", intervention, "interventions")
  if (correction) event("Pass", correction, "corrections")
  const action = !intervention ? "lint-anything recorded no request for a change." : intervention.startsWith("request:")
    ? "lint-anything blocked the attempt." : "lint-anything asked the agent to correct it."
  return el("li", correction ? "resolved" : "",
    el("span", "", describe(sample.breach, false)), el("span", "", icon("right"), action),
    el("span", "", icon("right"), correction ? describe(correction, true) : "No correction confirmed."), details)
}

function observation(row, samples, open) {
  const details = el("div", "observation")
  function evidence(title, total, matches) {
    if (!total) return
    const examples = samples.filter(matches)
    details.append(el("h3", "", title))
    if (examples.length) details.append(el("ul", "", ...examples.map((sample, i) => example(sample, open, examples.length > 1 ? i + 1 : 0))))
    if (total > examples.length)
      details.append(el("p", "", "No saved example for " + count(total - examples.length, "case") + "."))
  }
  evidence("Verified corrections", successes(row), item => item.correction)
  evidence("Corrections we couldn’t verify", row.interventions - successes(row),
    item => item.intervention && !item.correction)
  evidence("Violations without intervention", row.violations - row.interventions, item => !item.intervention)
  if (row.proposals) details.append(el("p", "", "The proposed action passed the rule. lint-anything could not confirm whether the agent carried it out."))
  if (row.pending) details.append(el("p", "", "The rule applied, but there’s no record yet of a check or the end of the case."))
  if (row.unevaluated) details.append(el("p", "", "The case ended before lint-anything completed a check of the agent’s work."))
  if (row.inconclusive) details.append(el("p", "", "lint-anything checked the agent’s work and couldn’t determine whether it followed the rule."))
  if (row.missing) details.append(el("p", "", "A required observation, such as the agent’s reply or the outcome of a command, was unavailable."))
  if (row.uncertain) details.append(el("p", "", "Older records don’t distinguish a skipped check from a check with an inconclusive result."))
  if (!row.violations && row.conclusive) details.append(el("p", "", "No violations recorded for this rule."))
  const audit = el("details", "technical", el("summary", "", "Technical details"),
    el("p", "", "Rule ID ", el("code", "", row.rule), " · Version ", el("code", "", row.version)),
    el("p", "", row.receipts ? of(row.delivered, row.receipts) + " reported receipts confirmed delivery." :
      row.disclosed ? "Delivery receipts unavailable." : "No reminders sent."),
    el("p", "", count(row.violations, "violation") + " · " + count(row.interventions, "intervention") + " · " +
      format(row.intercepted) + " corrected before execution · " + format(row.corrected) + " corrected afterward"))
  if (open) {
    const link = el("button", "trace-inspect", "Inspect decision traces", icon("right"))
    link.onclick = () => open({ rule: row.rule, version: row.version })
    audit.append(link)
  }
  details.append(audit)
  return details
}

const columns = ["Instruction for your agent", "Reminders sent", "On the first try", "When asked to correct it"]
function summary(row, title) {
  const results = el("span", "check-results")
  for (const [key, label, n] of outcomes(row)) results.append(el("span", "check-key " + key, format(n) + " " + label))
  if (!results.childElementCount) results.append("No checks recorded")
  const reminders = row.applicable ? of(row.disclosed, row.applicable) + (row.applicable === 1 ? " case" : " cases") : "No cases recorded"
  const corrections = row.interventions ? of(successes(row), row.interventions) + " verified" : "No change requested"
  return el("summary", "impact-grid", el("span", "rule-title", icon("right"), title),
    ...[reminders, results, corrections].map((value, i) =>
      el("span", "impact-cell", el("span", "cell-label", columns[i + 1]), value)))
}

function group(row, samples, open, info) {
  const revisions = row.versions
  const changed = info?.instruction && revisions.some(v => v.version !== info.version)
  const title = el("span", "", el("span", "instruction", info?.instruction ? "“" + info.instruction + "”" : "Rule ID · " + row.rule))
  if (changed) title.prepend(el("span", "revision-count", revisions.length === 1
    ? "Current wording · Results from an earlier version" : "Current wording · Results include earlier versions"))
  if (info?.instruction) title.prepend(el("span", "cell-label", columns[0]))
  if (revisions.length > 1) title.append(el("span", "revision-count", count(revisions.length, "version")))
  const rule = el("details", "session-rule", summary(row, title))
  const context = el("div", "rule-context")
  if (!info?.instruction) context.append(el("p", "", "The wording of this rule is unavailable."))
  if (info?.condition) context.append(el("p", "", el("strong", "", changed ? "Current condition" : "When this applies"), info.condition))
  if (row.learned) context.append(el("p", "", "Your agent learned this rule from feedback in this period."))
  if (row.repeats) context.append(el("p", "", "Someone repeated this correction in " + count(row.repeats, "later conversation") + "."))
  if (context.childElementCount) rule.append(context)
  for (const [i, version] of revisions.entries()) {
    const detail = observation(version, samples.get(row.rule + ":" + version.version) ?? [], open)
    if (revisions.length > 1 && version.learned) detail.prepend(el("p", "", "This was the first version learned from live feedback."))
    if (revisions.length > 1 && version.repeats) detail.prepend(el("p", "", "Repeated feedback in " + count(version.repeats, "later conversation") + "."))
    if (revisions.length === 1) rule.append(detail)
    else {
      const label = version.version === info?.version ? "Current version" : "Recorded version " + (i + 1)
      rule.append(el("details", "session-version", summary(version, label), detail))
    }
  }
  return rule
}

function breakdown(totals, open) {
  const first = totals.conclusive ? of(totals.passed, totals.conclusive) : "No clear results"
  const verified = totals.interventions ? of(successes(totals), totals.interventions) : "None requested"
  const details = el("details", "period-counts", el("summary", "", "All counts for actions and replies"),
    el("div", "observed",
      stat("Rules learned from feedback", format(totals.learned), open, "learned"),
      stat("Times a rule applied", format(totals.applicable), open, "matched"),
      stat("Cases with reminders sent", format(totals.disclosed), open, "sent"),
      stat("First passes among clear results", first, open, "conclusive"),
      stat("Corrections verified after intervention", verified, open, "corrections"),
      stat("Corrections repeated by people", format(totals.repeats), open, "repeats")))
  if (open) details.append(el("p", "", "Select a count to inspect saved decisions. Some checks may have no saved trace."))
  return details
}

export function showSessions(container, sessions, period, start, open) {
  container.hidden = false
  container.replaceChildren()
  container.append(el("h2", "", "How your agent followed the rules"))
  if (!sessions) {
    container.append(el("p", "unavailable", "Couldn’t load checks for agent actions and replies. Their results are unavailable."))
    return
  }
  const rows = sessions.versions[period]
  if (!rows.length) {
    container.append(el("p", "", sessions.versions.total.length
      ? "No activity recorded for actions and replies in this period. Try a longer date range."
      : "When a rule applies, you’ll see what lint-anything reminded your agent to do and whether the agent followed it."))
    return { ...total(rows), appliedRules: 0 }
  }
  const groups = byRule(rows)
  const totals = total(rows)
  const appliedRules = groups.filter(row => row.applicable).length
  if (totals.applicable) {
    const cases = count(totals.applicable, "case")
    const reminders = totals.disclosed === totals.applicable
      ? "It sent your agent a reminder each time."
      : totals.disclosed ? "It sent your agent a reminder in " + of(totals.disclosed, totals.applicable) + "."
        : "No reminders were sent."
    container.append(el("p", "", "lint-anything found " + cases + " where a rule applied to an action or reply. " + reminders))
  }
  const result = el("span", "count")
  result.setAttribute("aria-live", "polite")
  const heading = el("div", "tools", el("h3", "", "Rules", result))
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
  search.placeholder = "Search rules and versions"
  search.setAttribute("aria-label", search.placeholder)
  search.oninput = show
  let active = ""
  const choices = new Map()
  function show() {
    const query = search.value.trim().toLowerCase()
    for (const [key, button] of choices) button.setAttribute("aria-pressed", String(key === active))
    list.replaceChildren(tableHead)
    for (const row of groups) {
      if (active && !outcomes(row).some(([key]) => key === active)) continue
      const info = sessions.instructions?.[row.rule]
      const versionQuery = query && ![row.rule, info?.instruction, info?.condition].some(text => text?.toLowerCase().includes(query))
      if (versionQuery && !row.versions.some(r => r.version.includes(query))) continue
      const item = group(row, samples, open, info)
      if (versionQuery) {
        item.open = true
        item.querySelectorAll(".session-version").forEach((version, i) => {
          version.open = row.versions[i].version.includes(query)
        })
      }
      list.append(item)
    }
    const shown = list.childElementCount - 1
    result.textContent = active || query ? of(shown, groups.length) : format(shown)
    if (!shown) list.replaceChildren(el("p", "empty", "No matching rules. Try another search or filter."))
    list.scrollTop = 0
  }
  const panel = el("div", "session-panel")
  const results = outcomes(totals)
  panel.append(heading)
  if (results.length) {
    const track = el("div", "check-track")
    track.setAttribute("aria-hidden", "true")
    const filterable = results.length > 1
    const legend = el("div", "check-options", el("span", "", filterable ? "Filter by first result" : "First result"))
    legend.setAttribute("role", "group")
    legend.setAttribute("aria-label", filterable ? "Filter rules by first check outcome" : "First check outcome")
    for (const [key, label, n] of results) {
      const segment = el("span", key)
      segment.style.flexGrow = n
      track.append(segment)
      const text = format(n) + " " + label
      if (!filterable) {
        legend.append(el("span", "check-key " + key, text))
        continue
      }
      const button = el("button", "check-key " + key, text)
      button.title = "Show rules with this result. Select again to clear."
      button.onclick = () => { active = active === key ? "" : key; show() }
      choices.set(key, button)
      legend.append(button)
    }
    heading.append(legend)
    panel.append(track)
  }
  if (rows.length > 5) heading.append(el("div", "search", icon("search"), search))
  panel.append(list, breakdown(totals, open))
  container.append(panel)
  show()
  function showCorrection() {
    // A headline always covers the full period, even with a list filter.
    active = search.value = ""
    show()
    const sample = list.querySelector(".resolved")
    if (!sample) return
    const rule = sample.closest(".session-rule")
    rule.open = true
    const version = sample.closest(".session-version")
    if (version) version.open = true
    rule.firstElementChild.focus({ preventScroll: true })
    rule.firstElementChild.scrollIntoView({ block: "start" })
  }
  return { ...totals, appliedRules, showCorrection: list.querySelector(".resolved") ? showCorrection : undefined }
}
