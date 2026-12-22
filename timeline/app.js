import { el, icon, format, shortDate, date } from "./dom.js"
import { recentFixes } from "./inspection.js"
import { sample, sampleReview, sampleFixes } from "./example.js"
import { showSessions, times } from "./session-view.js"
import { traceExplorer } from "./trace-view.js"

const $ = selector => document.querySelector(selector)
const isExample = new URLSearchParams(location.search).has("example")
const viewerKey = () => new URLSearchParams(location.hash.slice(1)).get("view")
const viewer = viewerKey()
const home = location.pathname + location.search + (viewer ? "#view=" + encodeURIComponent(viewer) : "")
const ruleURL = name => home + (viewer ? "&rule=" : "#") + encodeURIComponent(name)
const traceURL = home + "&traces=1"
const traces = traceExplorer($("#traces"), request)
$("#impact-link").prepend(icon("back"))
$("#impact-link").onclick = () => {
  if (history.state?.fromImpact) history.go(-1 - (history.state.depth ?? 0))
  else {
    history.replaceState(null, "", home)
    navigate()
  }
}
// Keep the session selection, filters and any feedback text out of URLs.
function openTrace(filter) {
  history.replaceState({ ...history.state, y: scrollY }, "")
  history.pushState({ fromImpact: true, filter }, "", traceURL)
  navigate()
}
function inspectMetric(label, filter, className = "trace-inspect") {
  const button = el("button", className, label, icon("right"))
  button.onclick = () => openTrace(filter)
  return button
}
const pageSize = 10
let data, rows = [], page = 0
let period = "total", sort = "fixes", direction = -1

// Daily totals and a single keyboard stop for each chart. Arrow keys inspect
// individual days, including days with no activity.
function metric(kind, label, days, counts) {
  const values = days.map(day => counts.get(day) ?? 0)
  const max = Math.max(1, ...values)
  const total = values.reduce((n, c) => n + c, 0)
  const plot = el("div", "plot")
  const caption = el("span", "caption")
  const windowLabel = "Last " + days.length + " days"
  plot.tabIndex = 0
  plot.setAttribute("role", "slider")
  plot.setAttribute("aria-label", label + " by day")
  plot.setAttribute("aria-valuemin", 1)
  plot.setAttribute("aria-valuemax", days.length)
  let index = days.length - 1
  function inspect(i) {
    plot.children[index]?.classList.remove("current")
    index = i
    const text = date(Date.parse(days[i])) + " · " + format(values[i])
    plot.setAttribute("aria-valuenow", i + 1)
    plot.setAttribute("aria-valuetext", text)
    if (plot.matches(":focus, :hover")) {
      caption.textContent = text
      plot.children[i].classList.add("current")
    } else caption.textContent = "Daily count"
  }
  values.forEach((v, i) => {
    const fill = el("i", "")
    fill.style.height = 100 * v / max + "%"
    const bar = el("span", v ? "" : "zero", fill)
    bar.onpointerenter = () => inspect(i)
    plot.append(bar)
  })
  plot.onpointerleave = plot.onblur = plot.onfocus = () => inspect(index)
  plot.onkeydown = event => {
    const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1,
      ArrowUp: index + 1, Home: 0, End: days.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    inspect(Math.min(days.length - 1, Math.max(0, next)))
  }
  inspect(index)
  const legend = el("div", "legend", shortDate(Date.parse(days[0])), caption, shortDate(Date.parse(days.at(-1))))
  const singular = kind === "fixed" ? "verified fix" : "code rule learned"
  const title = el("h3", "", icon(kind), format(total) + " " + (total === 1 ? singular : label) + " · " + windowLabel)
  const chart = el("section", "metric trend " + kind, title, plot, legend)
  if (!isExample) title.append(inspectMetric("View traces", { metric: kind, since: days[0], scope: "artifact" }))
  return chart
}

function jumpTo(target) {
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: "start" })
}

function highlight(kind, title, number, unit, explanation, action, visit) {
  const card = el("section", "metric highlight " + kind,
    el("h2", "", icon(kind), title),
    el("div", "outcome", el("strong", "", number == null ? "—" : format(number)), " " + unit),
    el("p", "", explanation))
  if (visit) {
    const link = el("button", "explore", action, icon("right"))
    link.onclick = visit
    card.append(link)
  }
  return card
}

function highlights(sessions, learned, fixed) {
  const container = $("#highlights")
  const total = sessions ? learned + sessions.learned : null
  const example = rows.reduce((best, row) =>
    row.discovered && (!best || row.fixes > best.fixes) ? row : best, null)
  const learning = highlight("learned", "Learning from feedback", total, total === 1 ? "new rule" : "new rules",
    !sessions ? "The total is unavailable. Only code rule history could be loaded." :
    total ? format(sessions.learned) + " for actions and replies, " + format(learned) + " for code and project data." :
    sessions.appliedRules ? "lint-anything used " + format(sessions.appliedRules) +
      (sessions.appliedRules === 1 ? " existing rule" : " existing rules") +
      (sessions.disclosed ? " and reminded your agent " + times(sessions.disclosed) : "") + "." :
    "Tell your agent what to do differently. lint-anything can turn repeated feedback into a rule.",
    example ? "See how a rule was learned" : "Find rules to add",
    example ? () => viewRule(example, true) : () => jumpTo($("#rule-sources")))

  const code = highlight(fixed ? "fixed" : "tools", "Code and project data", fixed, fixed === 1 ? "verified fix" : "verified fixes",
    fixed ? "Your agent fixed issues flagged by lint-anything. Each fix passed a recheck. One edit can fix several issues." :
    rows.length ? "A fix counts when your agent corrects a flagged issue and the change passes the same rule." :
    "No code rules recorded yet. These rules check the files your agent edits.",
    rows.length ? "Explore code rules" : "How code rules work", () => jumpTo($("#artifacts")))
  container.replaceChildren(learning, actionHighlight(sessions), code)
  container.hidden = false
}

function actionHighlight(sessions) {
  const title = "Agent actions and replies"
  const visit = () => jumpTo($("#sessions"))
  if (!sessions) return highlight("help", title, null, "verified corrections", "Action and reply history is unavailable.")
  const { interventions, intercepted, corrected, passed, conclusive, applicable } = sessions
  const verified = intercepted + corrected
  if (interventions) {
    const pending = interventions - verified
    return highlight(verified ? "fixed" : "flag", title, verified,
      "of " + format(interventions) + (interventions === 1 ? " correction verified" : " corrections verified"),
      "lint-anything blocked an action or asked your agent for a change " + times(interventions) + ". " +
        (pending ? format(pending) + (pending === 1 ? " outcome is" : " outcomes are") + " unconfirmed." : "Your agent met the rule on recheck."),
      sessions.showCorrection ? "See a verified correction" : "See what happened", sessions.showCorrection ?? visit)
  }
  const results = []
  if (passed) results.push("Your agent passed " + format(passed) + (passed === 1 ? " check" : " checks") + " on the first try.")
  if (conclusive > passed) results.push(format(conclusive - passed) + (conclusive - passed === 1 ? " check failed." : " checks failed."))
  const { proposals, pending, unevaluated, inconclusive, missing, uncertain } = sessions
  if (proposals) results.push(format(proposals) + (proposals === 1 ? " proposal passed." : " proposals passed."))
  const cases = n => format(n) + (n === 1 ? " case" : " cases")
  const remaining = applicable - conclusive - proposals
  if ([pending, unevaluated, inconclusive, missing, uncertain].filter(Boolean).length > 2) {
    results.push("No verdict recorded for " + cases(remaining) + ".")
  } else {
    if (pending) results.push(cases(pending) + (pending === 1 ? " is pending." : " are pending."))
    if (unevaluated) results.push(cases(unevaluated) + " ended without a check.")
    if (inconclusive) results.push(format(inconclusive) + (inconclusive === 1 ? " check was" : " checks were") + " inconclusive.")
    if (missing) results.push(cases(missing) + " lacked evidence.")
    if (uncertain) results.push("Older records lack detail for " + cases(uncertain) + ".")
  }
  return highlight("feedback", title, 0, "verified corrections",
    applicable ? "No changes requested. " + results.join(" ") :
      "No cases recorded in this period. lint-anything can ask your agent to revise an action or reply.",
    "See what was checked", applicable ? visit : null)
}

function overview(requested = 0) {
  const { today, lessons, daily, fixes } = data
  const length = { week: 7, month: 30, quarter: 90, total: 30 }[period]
  const days = Array.from({length}, (_, i) =>
    new Date(Date.parse(today) - (length - 1 - i) * 86400000).toISOString().slice(0, 10))
  const catalogue = new Map()
  const discoveries = new Map()
  for (const lesson of lessons) {
    const day = lesson.discoveredAt?.slice(0, 10)
    const discovered = day && day <= today && (period === "total" || day >= days[0])
    if (discovered) discoveries.set(day, (discoveries.get(day) ?? 0) + 1)
    catalogue.set(lesson.rule, { ...lesson, discovered, fixes: 0 })
  }
  for (const record of fixes) {
    const entry = catalogue.get(record.rule) ?? { rule: record.rule, summary: "", active: false }
    entry.fixes = record[period]
    catalogue.set(entry.rule, entry)
  }
  rows = Array.from(catalogue.values())
  const since = period === "total" ? undefined : days[0]
  const sessions = showSessions($("#sessions"), data.sessions, period, days[0], isExample ? undefined :
    filter => openTrace({ scope: "session", since, ...filter }))
  const found = rows.filter(r => r.discovered).length
  const fixed = rows.reduce((sum, r) => sum + r.fixes, 0)
  highlights(sessions, found, fixed)
  $("#artifacts").hidden = false
  $("#workspace").hidden = !rows.length
  $("#code-intro").hidden = !rows.length
  $("#code-example").hidden = !!rows.length
  $("#metrics").replaceChildren()
  if (rows.length) {
    $("#metrics").append(
      metric("learned", "code rules learned", days, discoveries),
      metric("fixed", "verified fixes", days, new Map(daily.map(r => [r.day, r.count]))))
  }
  const empty = !rows.length && data.sessions?.versions.total.length === 0
  $("#ranges").hidden = false
  for (const button of $("#ranges").children) button.setAttribute("aria-pressed", String(button.dataset.range === period))
  $("#message").hidden = !empty
  if (empty) {
    const link = el("a", "cta", "Explore an example project")
    link.href = $("#example").href
    $("#message").replaceChildren(el("h2", "", "No activity recorded yet"),
      el("p", "", "Next time your agent makes a mistake, tell it what you expected. For example, “Please open pull requests ready for review.”"),
      el("p", "", "Once a rule is active, refresh here to see when it applied and what the agent did."), link)
  }
  showRules(requested)
}

function viewRule(row, fromOverview = false) {
  history.replaceState({ page, period, sort, direction, fromOverview, query: $("#search").value,
    filter: $("#filter").value, y: scrollY, rule: row.rule }, "")
  history.pushState({ fromTable: true }, "", ruleURL(row.rule))
  navigate()
}

function showRules(requested) {
  const query = $("#search").value.trim().toLowerCase()
  const filter = $("#filter").value
  const matches = rows.filter(r => {
    if (filter === "discovered" && !r.discovered) return false
    if (filter === "fixed" && !r.fixes) return false
    if (filter === "active" && !r.active) return false
    if (filter === "inactive" && r.active) return false
    return (r.rule + " " + r.summary).toLowerCase().includes(query)
  })
  matches.sort((a,b) => {
    if (sort === "discoveredAt" && Boolean(a.discoveredAt) !== Boolean(b.discoveredAt)) return a.discoveredAt ? -1 : 1
    const by = sort === "fixes" ? a.fixes - b.fixes : sort === "rule" ?
      (a.summary || a.rule).localeCompare(b.summary || b.rule) : (a[sort] ?? "").localeCompare(b[sort] ?? "")
    return direction * by || a.rule.localeCompare(b.rule)
  })
  for (const button of document.querySelectorAll("#workspace thead button")) {
    const on = button.dataset.sort === sort
    button.parentElement.setAttribute("aria-sort", on ? (direction > 0 ? "ascending" : "descending") : "none")
    button.querySelector("svg")?.remove()
    if (on) button.append(icon(direction > 0 ? "up" : "down"))
  }
  const max = rows.reduce((n,r) => Math.max(n, r.fixes), 1)
  page = Math.min(requested, Math.max(0, Math.ceil(matches.length / pageSize) - 1))
  const start = page * pageSize
  const visible = matches.slice(start, start + pageSize)
  const body = $("#rules")
  body.replaceChildren()
  for (const r of visible) {
    const open = el("a", "open-rule", r.summary ? "“" + r.summary + "”" : "Rule ID · " + r.rule, icon("right"))
    open.href = ruleURL(r.rule)
    const title = el("div", "title", open)
    if (!r.active) title.append(el("span", "archived", "Inactive"))
    const name = el("th", "", title)
    if (r.summary && rows.some(other => other !== r && other.summary === r.summary))
      name.append(el("p", "rule-scope", r.rule))
    name.scope = "row"
    const bar = el("i", "")
    bar.style.width = 100 * r.fixes / max + "%"
    const discovered = r.discoveredAt ? date(Date.parse(r.discoveredAt)) : "No record"
    const row = el("tr", "rule", name, el("td", "discovery", discovered),
      el("td", "", el("div", "score", el("span", "track", bar), format(r.fixes))))
    row.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      viewRule(r)
    }
    body.append(row)
  }
  if (!matches.length) {
    const empty = el("td", "empty", "No matching rules. Try another search or filter.")
    empty.colSpan = 3
    body.append(el("tr", "", empty))
  }
  $("#count").textContent = format(matches.length)
  $("#prev").disabled = !page
  $("#next").disabled = start + pageSize >= matches.length
  $("#showing").textContent = matches.length
    ? format(start + 1) + "–" + format(start + visible.length) + " of " + format(matches.length) : "No results"
}

function sessionLink({ agent, session, id }) {
  const key = id ?? session
  const noun = id ? "session ID" : "session token"
  const label = el("code", "", key.slice(0, 8))
  const button = el("button", "session", label, icon("copy"))
  button.title = "Copy " + noun + " · " + key
  button.setAttribute("aria-label", button.title)
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(key)
      label.textContent = "Copied"
      setTimeout(() => { label.textContent = key.slice(0, 8) }, 1500)
    } catch {
      label.textContent = key
    }
  }
  return el("span", "source", agent + (id ? " session" : " session token"), button)
}

function ruleHistory(review, samples) {
  const history = $("#rule-history")
  function event(title, at, source) {
    const stamp = at.length > 10 ? " · " + at.slice(11, 16) + " UTC" : ""
    const time = el("time", "", date(Date.parse(at)) + stamp)
    time.dateTime = at
    history.append(el("div", "", el("span", "", title), time, source ?? ""))
  }
  if (review?.at) {
    const { feedback, verifiedBy, at } = review
    for (const [i, message] of feedback.entries()) {
      event("Feedback " + (i + 1), message.at, sessionLink(message))
    }
    const verifier = feedback.find(message => message.session === verifiedBy)
    event("Rule activated", at, verifier && sessionLink(verifier))
  }
  for (const sample of samples) event("Verified fix", sample.day, el("code", "", sample.location))
}

function step(kind, title, body) {
  return el("section", "step " + kind, el("span", "marker", icon(kind)), el("h3", "", title), body)
}

function reviewSteps(review) {
  if (!review?.at) return el("p", "unavailable", "This project has no saved record of how the rule was added.")
  const { feedback, correction, automatic } = review
  const steps = el("div", "steps")
  for (const { quote, agent } of feedback) {
    if (quote) steps.append(step("feedback", "Feedback to " + (agent === "Agent" ? "the agent" : agent),
      el("blockquote", "", quote)))
  }
  if (!steps.childElementCount && correction) {
    const summary = step("learned", "The agent’s summary", el("p", "correction", correction))
    summary.append(el("p", "note", "The original feedback is unavailable."))
    steps.append(summary)
  }
  steps.append(step("fixed", automatic ? "The agent turned this feedback into a rule" : "The rule passed its tests",
    el("p", "", "lint-anything tested the rule on examples, then activated it for this project.")))
  return steps
}

function ruleImpact(counts) {
  const heading = el("h2", "", icon("fixed"), "Verified fixes for this rule")
  const total = el("div", "lifetime", el("strong", "", format(counts.total)), "All time")
  const context = el("p", "", counts.total
    ? "The agent reported fixing problems flagged by lint-anything. Each edit passed a second check against this rule."
    : "No fixes recorded yet. A fix counts when the agent reports correcting a problem and the edit passes this rule.")
  $("#rule-impact").replaceChildren(heading, total, context)
  if (!counts.total) return
  const breakdown = el("div", "breakdown")
  for (const [key, days] of [["week", 7], ["month", 30], ["quarter", 90]]) {
    const bar = el("i", "")
    bar.style.width = 100 * counts[key] / counts.total + "%"
    breakdown.append(el("div", "score", el("span", "", "Last " + days + " days"),
      el("span", "track", bar), format(counts[key])))
  }
  $("#rule-impact").append(breakdown)
}

async function showReview(rule) {
  document.title = "Project rule · " + data.project
  $("#rule-technical").open = false
  $("#rule-history").replaceChildren()
  $("#rule-name").textContent = rule.rule
  $("#rule-status").textContent = rule.active ? "Active" : "Inactive"
  $("#rule-status").className = rule.active ? "active" : ""
  $("#rule-summary").textContent = rule.summary ? "“" + rule.summary + "”" : "This rule’s wording is unavailable"
  $("#rule-trace").replaceChildren()
  if (!isExample) $("#rule-trace").append(inspectMetric("Inspect decision traces",
    { rule: rule.rule, scope: "artifact" }))
  const counts = data.fixes.find(item => item.rule === rule.rule) ?? { total: 0 }
  ruleImpact(counts)
  const loading = el("p", "", "Reading the initial review…")
  $("#evidence").replaceChildren(el("h2", "", rule.discoveredAt ? "How feedback became a rule" : "How this rule was added"), loading)
  try {
    const review = isExample ? sampleReview(rule) : await request("/timeline?rule=" + encodeURIComponent(rule.rule))
    if (!loading.isConnected) return
    loading.replaceWith(reviewSteps(review))
    const samples = isExample ? sampleFixes(rule.rule) : review?.samples ?? []
    ruleHistory(review, samples)
    if (counts.total || samples.length) recentFixes($("#recent-fixes"), samples)
  } catch (error) {
    if (error === locked) return showLocked()
    loading.textContent = "Couldn’t read this review. Check the local server and refresh."
  }
}

// Keep the viewer key in the fragment and preserve links to example rules.
// Restore the table even when the user reloaded a rule before navigating back.
history.scrollRestoration = "manual"
function navigate() {
  if (viewerKey() !== viewer) return location.reload()
  if (!data) return
  const url = location.pathname + location.search + location.hash
  const selected = url === home ? null : rows.find(row => ruleURL(row.rule) === url)
  const state = history.state
  const tracing = !isExample && url === traceURL
  $("#trace-link").hidden = isExample || tracing
  $("#impact-link").hidden = !tracing
  $("#example").hidden = tracing
  $("#help").hidden = tracing
  $("#traces").hidden = !tracing
  $("#detail").hidden = !selected
  $("#dashboard").hidden = Boolean(selected) || tracing
  $("#evidence").replaceChildren()
  $("#recent-fixes").replaceChildren()
  $("#recent-fixes").hidden = true
  if (tracing) {
    document.title = "Decision traces · " + data.project
    window.scrollTo(0, 0)
    traces.open(state?.filter)
    return
  }
  traces.close()
  if (selected) {
    showReview(selected)
    $("#rule-summary").focus({ preventScroll: true })
    window.scrollTo(0, 0)
  } else {
    document.title = data.project + " · Project impact"
    if (state?.rule) {
      period = state.period
      sort = state.sort
      direction = state.direction
      $("#search").value = state.query
      $("#filter").value = state.filter
      overview(state.page)
      const link = state.fromOverview ? $("#highlights .learned button") :
        Array.from(document.querySelectorAll(".open-rule")).find(a => a.getAttribute("href") === ruleURL(state.rule))
      link?.focus({ preventScroll: true })
    }
    window.scrollTo(0, state?.y ?? 0)
  }
}
window.onpopstate = navigate
$("#back").prepend(icon("back"))
$("#back").href = home
$("#back").onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (history.state?.fromTable) history.back()
  else {
    history.replaceState(null, "", home)
    navigate()
  }
}

const locked = new Error("Dashboard link missing or expired")
function showLocked() {
  $("#rule-sources").hidden = true
  clearPrompt()
  data = null
  traces.close()
  $("#traces").hidden = true
  $("#trace-link").hidden = true
  $("#impact-link").hidden = true
  $("#detail").hidden = true
  $("#dashboard").hidden = false
  $("#workspace").hidden = true
  $("#rule-history").replaceChildren()
  $("#ranges").hidden = true
  $("#highlights").replaceChildren()
  $("#highlights").hidden = true
  $("#sessions").hidden = true
  $("#sessions").replaceChildren()
  $("#artifacts").hidden = true
  $("#metrics").replaceChildren()
  $("#project").replaceChildren()
  document.title = "Project impact · lint-anything"
  $("#message").hidden = false
  $("#message").replaceChildren(el("h2", "", "Open the full dashboard link"),
    el("p", "", "Use the link printed when you started this server. Each restart creates a new link."))
}

async function request(url, payload) {
  const headers = { "X-Lint-Anything": "timeline" }
  if (viewer) headers["X-Lint-Anything-View"] = viewer
  const options = { headers }
  if (payload) {
    options.method = "POST"
    headers["Content-Type"] = "application/json"
    options.body = JSON.stringify(payload)
  }
  const response = await fetch(url, options)
  if (response.status === 403) throw locked
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not read the project.")
  return response.json()
}

async function load() {
  $("#refresh").disabled = true
  try {
    if (!$("#traces").hidden) return await traces.refresh()
    const refreshingTable = data && !$("#dashboard").hidden
    data = isExample ? sample() : await request("/timeline")
    $("#rule-sources").hidden = false
    $("#project").replaceChildren(icon("repo"), el("span", "", data.project))
    $("#project").append(el("span", isExample ? "sample" : "scope", isExample ? "Example data" : "This checkout only"))
    overview(page)
    if (!refreshingTable || !$("#detail").hidden) navigate()
  } catch (error) {
    if (error === locked) return showLocked()
    const message = $("#detail").hidden ? $("#message") : $("#evidence")
    message.hidden = false
    message.textContent = "Could not refresh the report. Check the local server and project files, then try again."
  } finally {
    $("#refresh").disabled = false
  }
}

// The dashboard only copies a request. The agent reviews sources with the user.
const skillScope = $("#skill-scope")
const skillName = $("#skill-name")
const fallback = $("#prompt-fallback")
const copyStatus = $("#copy-status")
let resetCopy

function clearPrompt() {
  clearTimeout(resetCopy)
  fallback.hidden = true
  fallback.value = ""
  copyStatus.textContent = ""
}

async function copyPrompt(text) {
  clearPrompt()
  try {
    await navigator.clipboard.writeText(text)
    copyStatus.textContent = "Prompt copied. Paste it into your coding agent in this project."
    resetCopy = setTimeout(clearPrompt, 4500)
  } catch {
    copyStatus.textContent = "Clipboard unavailable. Copy the selected prompt and paste it into your coding agent."
    fallback.value = text
    fallback.hidden = false
    fallback.focus()
    fallback.select()
  }
}

function reviewGuide(source) {
  return copyPrompt(source + " Follow the guide review in node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/policies.md. " +
    "Show me the paths and ask before sending excerpts to the configured decision model. " +
    "For each proposed rule, cite the source, explain when it applies, preserve exceptions and give an example it would catch. " +
    "Flag overlaps and instructions that cannot be checked. Leave the files unchanged and proposals inactive.")
}

for (const button of document.querySelectorAll("#rule-sources button")) button.prepend(icon("copy"))
$("#learn-history").onclick = () => copyPrompt($("#history-prompt").value)
$("#learn-agents").onclick = () => reviewGuide("Find instructions lint-anything can check in this project’s AGENTS.md files. Respect nested directory overrides.")
skillScope.onchange = () => {
  clearPrompt()
  skillName.hidden = skillScope.value !== "one"
  if (!skillName.hidden) skillName.focus()
}
skillName.oninput = clearPrompt
$("#learn-skills").onclick = () => {
  if (skillScope.value === "all")
    return reviewGuide("Find instructions lint-anything can check in all of this project’s SKILL.md files and their relevant references. Group proposals by skill.")
  if (!skillName.reportValidity()) return
  return reviewGuide("Find instructions lint-anything can check in the SKILL.md and relevant references for the project skill named or located at " +
    JSON.stringify(skillName.value.trim()) + ". Ask me to clarify any ambiguous match.")
}

$(".search").prepend(icon("search"))
$("#search").oninput = $("#filter").onchange = () => showRules(0)
$("#refresh").append(icon("refresh"))
$("#trace-link").prepend(icon("trace"))
$("#trace-link").href = traceURL
$("#trace-link").onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  openTrace()
}
$("#refresh").onclick = load
$("#help").prepend(icon("help"))
$("#help").onclick = () => $("#guide").showModal()
for (const close of document.querySelectorAll("dialog form button")) close.append(icon("close"))
for (const button of $("#ranges").children) {
  button.onclick = () => { if (data) { period = button.dataset.range; overview() } }
}
for (const button of document.querySelectorAll("#workspace thead button")) {
  button.onclick = () => {
    const field = button.dataset.sort
    direction = sort === field ? -direction : field === "rule" ? 1 : -1
    sort = field
    showRules(0)
  }
}
function changePage(next) {
  showRules(next)
  $("#workspace").scrollIntoView({ block: "start" })
}
$("#next").onclick = () => changePage(page + 1)
$("#prev").onclick = () => changePage(page - 1)
if (isExample) {
  $("#example").textContent = "View my project"
  $("#example").href = "/"
  $("#refresh").hidden = true
}
if (viewer) $("#example").hash = "view=" + encodeURIComponent(viewer)
load()
