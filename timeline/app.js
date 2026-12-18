import { el, icon, format, shortDate, date } from "./dom.js"
import { recentFixes } from "./inspection.js"
import { sample, sampleReview, sampleFixes } from "./example.js"
import { showSessions } from "./session-view.js"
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
function metric(kind, label, value, days, counts, description, since) {
  const values = days.map(day => counts.get(day) ?? 0)
  const max = Math.max(1, ...values)
  const total = values.reduce((n, c) => n + c, 0)
  const plot = el("div", "plot")
  const caption = el("span", "caption")
  const noun = kind === "fixed" ? (total === 1 ? "fix" : "fixes") : (total === 1 ? "rule" : "rules")
  const info = format(total) + " " + noun + " in " + days.length + " days"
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
    } else caption.textContent = info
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
  const title = isExample ? label : inspectMetric(label, { metric: kind, since, scope: "artifact" })
  return el("section", "metric " + kind, el("h2", "", icon(kind), title),
    el("strong", "", format(value)), el("p", "", description), plot, legend)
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
  showSessions($("#sessions"), data.sessions, period, days[0], isExample ? undefined :
    filter => openTrace({ scope: "session", since, ...filter }))
  const withSessions = !$("#sessions").hidden
  $("#artifacts").hidden = !withSessions || !rows.length
  $("#metrics").hidden = withSessions && !rows.length
  const found = rows.filter(r => r.discovered).length
  const fixed = rows.reduce((sum, r) => sum + r.fixes, 0)
  $("#metrics").replaceChildren(
    metric("learned", "Rules discovered and verified", found, days, discoveries,
      "Learned automatically from your feedback.", since),
    metric("fixed", "Agent mistakes caught and fixed", fixed, days, new Map(daily.map(r => [r.day, r.count])),
      "Flagged by lint-anything, fixed by your agents and rechecked.", since))
  for (const button of $("#ranges").children) button.setAttribute("aria-pressed", String(button.dataset.range === period))
  $("#message").hidden = Boolean(rows.length) || withSessions
  $("#workspace").hidden = !rows.length
  if (!rows.length) {
    const link = el("a", "cta", "Explore an example")
    link.href = $("#example").href
    $("#message").replaceChildren(el("h2", "", "No impact recorded yet"),
      el("p", "", "Teach your agent a rule and refresh to see its impact here."), link)
  }
  showRules(requested)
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
    const by = sort === "fixes" ? a.fixes - b.fixes : (a[sort] ?? "").localeCompare(b[sort] ?? "")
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
    const open = el("a", "open-rule", el("code", "", r.rule), icon("right"))
    open.href = ruleURL(r.rule)
    const title = el("div", "title", open)
    if (!r.active) title.append(el("span", "archived", "Inactive"))
    const name = el("th", "", title)
    name.scope = "row"
    if (r.summary) name.append(el("p", "", r.summary))
    const bar = el("i", "")
    bar.style.width = 100 * r.fixes / max + "%"
    const discovered = r.discoveredAt ? date(Date.parse(r.discoveredAt)) : "—"
    const row = el("tr", "rule", name, el("td", "discovery", discovered),
      el("td", "", el("div", "score", el("span", "track", bar), format(r.fixes))))
    row.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      history.replaceState({ page, period, sort, direction, query: $("#search").value, filter, y: scrollY, rule: r.rule }, "")
      history.pushState({ fromTable: true }, "", open.href)
      navigate()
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

function entry(kind, title, at) {
  const stamp = at.length > 10 ? " · " + at.slice(11, 16) + " UTC" : ""
  const time = el("time", "", date(Date.parse(at)) + stamp)
  time.dateTime = at
  return el("section", "step " + kind, el("span", "marker", icon(kind)),
    el("div", "step-head", el("h3", "", title), time))
}

function reviewSteps(review) {
  if (!review?.at) return el("p", "unavailable", "No initial review was saved for this rule.")
  const { feedback, verifiedBy, at, correction } = review
  const steps = el("div", "steps")
  for (const message of feedback) {
    const step = entry("feedback", message.quote ? "You" : "Supporting feedback", message.at)
    step.querySelector("h3").append(sessionLink(message))
    if (message.quote) step.append(el("blockquote", "", message.quote))
    steps.append(step)
  }
  if (!feedback.some(message => message.quote)) {
    steps.append(el("section", "step learned", el("span", "marker", icon("learned")),
      el("h3", "", "Agent summary"), el("p", "correction", correction),
      el("p", "note", "The original wording isn’t available in this checkout.")))
  }
  const verified = entry("fixed", "Verified and activated", at)
  const verifier = feedback.find(message => message.session === verifiedBy)
  if (verifier) verified.append(sessionLink(verifier))
  steps.append(verified)
  return steps
}

function ruleImpact(rule) {
  const counts = data.fixes.find(item => item.rule === rule) ?? { total: 0, week: 0, month: 0, quarter: 0 }
  const heading = el("h2", "", icon("fixed"), "Agent mistakes caught and fixed")
  const total = el("div", "lifetime", el("strong", "", format(counts.total)), "All time")
  const breakdown = el("div", "breakdown")
  for (const [key, days] of [["week", 7], ["month", 30], ["quarter", 90]]) {
    const bar = el("i", "")
    bar.style.width = 100 * counts[key] / Math.max(counts.total, 1) + "%"
    breakdown.append(el("div", "score", el("span", "", "Last " + days + " days"),
      el("span", "track", bar), format(counts[key])))
  }
  $("#rule-impact").replaceChildren(heading, total, breakdown)
}

async function showReview(rule) {
  document.title = rule.rule + " · " + data.project
  $("#rule-name").textContent = rule.rule
  $("#rule-status").textContent = rule.active ? "Active" : "Inactive"
  $("#rule-status").className = rule.active ? "active" : ""
  $("#rule-summary").textContent = rule.summary || rule.rule
  $("#rule-trace").replaceChildren()
  if (!isExample) $("#rule-trace").append(inspectMetric("Inspect decision traces",
    { rule: rule.rule, scope: "artifact" }))
  ruleImpact(rule.rule)
  const loading = el("p", "", "Reading the initial review…")
  $("#evidence").replaceChildren(el("h2", "", rule.discoveredAt ? "How this rule was learned" : "Rule origin"), loading)
  try {
    const review = isExample ? sampleReview(rule) : await request("/timeline?rule=" + encodeURIComponent(rule.rule))
    if (!loading.isConnected) return
    loading.replaceWith(reviewSteps(review))
    const samples = isExample ? sampleFixes(rule.rule) : review?.samples ?? []
    recentFixes($("#recent-fixes"), samples)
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
      const link = Array.from(document.querySelectorAll(".open-rule")).find(a => a.getAttribute("href") === ruleURL(state.rule))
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
  $("#learn-history").hidden = true
  $("#history-prompt").hidden = true
  $("#history-status").textContent = ""
  data = null
  traces.close()
  $("#traces").hidden = true
  $("#trace-link").hidden = true
  $("#impact-link").hidden = true
  $("#detail").hidden = true
  $("#dashboard").hidden = false
  $("#workspace").hidden = true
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
    $("#learn-history").hidden = isExample
    $("#project").replaceChildren(icon("repo"), el("span", "", data.project))
    if (isExample) $("#project").append(el("span", "sample", "Example data"))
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

// Copy only the static request. The coding agent handles consent and import.
const learn = $("#learn-history")
const promptText = $("#history-prompt")
const copyStatus = $("#history-status")
let resetCopy
learn.prepend(icon("copy"))
learn.onclick = async () => {
  clearTimeout(resetCopy)
  try {
    await navigator.clipboard.writeText(promptText.value)
    promptText.hidden = true
    copyStatus.textContent = "Prompt copied. Paste it into your coding agent in this project."
    resetCopy = setTimeout(() => { copyStatus.textContent = "" }, 4500)
  } catch {
    copyStatus.textContent = "Clipboard unavailable. Copy the selected prompt and paste it into your coding agent."
    promptText.hidden = false
    promptText.focus()
    promptText.select()
  }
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
