import { el, icon } from "./dom.js"
import { button, choice, count, empty, expand, grouped, heading, hosts, labels, learningTitle, muted, pair, search } from "./trace-dom.js"

const localDate = new Intl.DateTimeFormat(undefined, { dateStyle: "long" })
const localTime = new Intl.DateTimeFormat(undefined, { timeStyle: "short" })

function day(at) {
  const now = new Date()
  const date = new Date(at).toDateString()
  if (date === now.toDateString()) return "Today"
  now.setDate(now.getDate() - 1)
  return date === now.toDateString() ? "Yesterday" : localDate.format(at)
}

export function task(events) {
  const titled = events.filter(e => e.title && e.title !== e.kind)
  return titled.find(e => e.kind === "prompt")?.title || titled.find(e => e.kind === "stop")?.title ||
    titled[0]?.title || "Conversation without a recorded prompt"
}

const modes = {
  all: ["All activity", () => true],
  sent: ["Guidance", e => e.guidance && !e.blocked],
  blocked: ["Interventions", e => e.blocked],
  learning: ["Learning", e => e.learning || e.learned?.length || e.repeats?.length],
  fixed: ["Corrections", e => e.corrections?.length || e.fixes?.length],
  quiet: ["Silent decisions", e => !e.guidance && (e.questions || e.sessionRules?.length || e.artifactRules?.length)],
  missing: ["Missing evidence", e => e.incomplete || e.skipped]
}

// Retention removes the oldest events first, sometimes while the list is
// open. Only an explicit search or impact link targets a particular event.
export function conversationEntry(events, selected, requested) {
  return requested ? selected[0] : events.at(-1)
}

export function conversations(index, state, open, { experiments, narrow, includes, clear, findText, simple }) {
  const page = el("div", "tr-stack tr-browser")
  const all = grouped(index.events.filter(e => narrow || e.host !== "helper"), e => e.session)
  const available = [...all.values()].filter(events => !experiments ||
    events.some(e => e.host !== "helper" && (e.sessionRules?.length || e.artifactRules?.length)))
  const results = el("div", "tr-days")
  let timer, fullText, failed
  function searchText() {
    clearTimeout(timer)
    fullText = failed = undefined
    const query = state.query
    if (!query) return
    timer = setTimeout(async () => {
      if (!page.isConnected) return
      try {
        const ids = await findText(query)
        if (query !== state.query || !page.isConnected) return
        fullText = new Set(ids)
      } catch {
        if (query !== state.query || !page.isConnected) return
        failed = true
      }
      render()
    }, 180)
  }
  const find = search("Search conversations", value => {
    state.query = value
    state.limit = 40
    searchText()
    render()
  })
  find.querySelector("input").value = state.query ?? ""
  find.querySelector("input").maxLength = 2000
  searchText()
  const filters = el("div", "tr-filters", find)
  const hostNames = [...new Set(available.map(events => events[0].host))]
  if (!hostNames.includes(state.host)) state.host = ""
  if (!simple && hostNames.length > 1) filters.append(choice("Filter by agent", [["", "All agents"],
    ...hostNames.map(key => [key, hosts[key]])], state.host, value => {
      state.host = value
      state.limit = 40
      render()
    }))
  if (!simple) filters.append(choice("Filter by activity", Object.entries(modes).map(([key, [label]]) => [key, label]),
    state.mode ?? "all", value => {
      state.mode = value
      state.limit = 40
      render()
    }))
  if (experiments) page.append(heading("Choose a conversation to replay"))
  if (narrow) page.append(pair(heading(narrow), button(["Clear filter", icon("close")], clear, "tr-link")))
  page.append(filters, results)
  function render() {
    const matches = []
    const titles = new Map()
    const requested = state.query || state.mode && state.mode !== "all" || narrow
    for (const events of available) {
      // A prompt can identify the task and a later tool call the intervention.
      // Focus activity matches when filtering, otherwise visit the text hits.
      const hits = state.query && events.filter(e => fullText?.has(e.id) ||
        [e.title, e.session, labels[e.kind], hosts[e.host], ...e.rulesTouched, ...e.sessionRules ?? []]
          .join(" ").toLowerCase().includes(state.query))
      if (hits && !hits.length) continue
      const scope = hits && !narrow && (!state.mode || state.mode === "all") ? hits : events
      const selected = scope.filter(e => (!state.host || state.host === e.host) && includes(e) &&
        modes[state.mode ?? "all"][1](e))
      if (!selected.length) continue
      const title = task(events)
      const at = events.at(-1).at
      const group = day(at)
      const key = JSON.stringify([group, title])
      const entry = conversationEntry(events, selected, requested)
      titles.set(key, (titles.get(key) ?? 0) + 1)
      matches.push({ title, key, at, group, entry, selected, hit:hits?.[0] })
    }
    matches.sort((a,b) => b.at - a.at)
    if (failed) {
      results.replaceChildren(empty("Conversation search failed. Refresh to try again."))
      return
    }
    if (!matches.length && state.query && !fullText) {
      results.replaceChildren(muted("Searching conversations…"))
      return
    }
    if (!matches.length) {
      results.replaceChildren(empty(!available.length && experiments ? "No conversations with recorded rules to replay." :
        !available.length && !narrow ? "No conversations captured yet." : "No conversations match this search."))
      return
    }
    const limit = state.limit ?? 40
    const groups = grouped(matches.slice(0,limit), m => m.group)
    results.replaceChildren()
    for (const [label, entries] of groups) {
      const section = el("section", "tr-day", heading(label))
      for (const {title, key, at, entry, selected, hit} of entries) {
        const sub = titles.get(key) > 1 ? localTime.format(at) : ""
        const content = el("span", "tr-task", el("span", "tr-preview", title))
        if (state.mode === "blocked") content.append(muted(count(selected.length, "intervention")))
        if (hit?.title && hit.title !== title && hit.title.toLowerCase().includes(state.query))
          content.append(muted(hit.title))
        const link = button([icon(experiments ? "compare" : "feedback"), content, sub ? muted(sub) : "", icon("right")],
          () => open(entry, !!requested, selected), "tr-conversation")
        section.append(link)
      }
      results.append(section)
    }
    if (matches.length > limit) results.append(button("Show more conversations", () => {
      state.limit = limit + 40
      render()
      results.querySelectorAll(".tr-conversation")[limit]?.focus()
    }))
  }
  render()
  return page
}

// Only display a message as sent if it appeared on the recorded host channel.
export function delivered(e) {
  if (!e.guidance) return
  const wire = JSON.stringify(e.steps.find(s => s.kind === "host")?.output ?? null)
  return [e.reply?.block, e.reply?.guidance, e.reply?.warning].find(t => t && wire.includes(JSON.stringify(t)))
}

// Connect an Antigravity delivery to the opportunity that queued it. The
// resume event has no assessment of its own. A previous turn with the same
// rule ID is insufficient to establish provenance.
export function deferredSource(records, event, id) {
  if (event.kind !== "resume") return
  const receipt = event.observations?.find(o => o.disclosed && o.rule === id)
  if (!receipt?.opportunity) return
  return records.findLast(e => e.at <= event.at && e.graph?.some(g =>
    g.id === id && g.reason === "Awaiting a context channel") &&
    e.observations?.some(o => o.rule === id && o.opportunity === receipt.opportunity && o.version === receipt.version))
}

export function eventTitle(e) {
  if (e.host === "helper") return learningTitle(e)
  if (e.kind === "prompt") return e.annotated ? "Your feedback" : "You"
  if (e.kind === "stop") return e.followUp ? "Revised response" : "Agent"
  if (e.kind === "result") return e.event?.success === false ? "Tool failed" :
    e.event?.success ? "Tool succeeded" : "Tool result"
  return labels[e.kind] ?? e.kind
}

export function message(e) {
  if (e.host === "helper") {
    const step = e.steps.find(s => s.kind === "lifecycle" && s.principle)
    if (step) return step.principle
    if (e.steps.some(s => s.kind === "lifecycle" && s.ready)) return "Ready for verification"
    return e.rulesTouched.join(", ")
  }
  return e.event?.text || (e.kind !== "prompt" && e.kind !== "stop" && e.title !== e.kind ? e.title : "")
}

export function gap(e) {
  if (e.skipped) return e.skipped
  const errors = e.modelErrors ?? e.steps.filter(s => s.kind === "model").flatMap(s => s.errors?.filter(Boolean) ?? [])
  if (errors.length) return "Model answer unavailable · " + [...new Set(errors)].join(", ")
  if (!e.incomplete) return
  if (e.steps.some(s => s.kind === "model" && s.status && s.status !== "ok")) return "Model request incomplete"
  if (e.kind === "stop" && e.prefix?.length) {
    const results = new Set(e.prefix.filter(step => step.kind === "result").map(step => step.call))
    const pending = e.prefix.filter(step => step.kind === "request" && step.call && !step.denied && !results.has(step.call))
    if (pending.length) return pending.length === 1 ?
      "No result was recorded for " + (pending[0].tool ? "the " + pending[0].tool + " request." : "a tool request.") :
      "No results were recorded for " + count(pending.length, "tool request") + "."
  }
  return "Incomplete evidence"
}

function activity(e, inspect, records) {
  const line = el("div", "tr-involvement")
  function action(label, text, name = "trace", rule, family, view) {
    const visible = text && text.length > 200 ? text.slice(0, 197) + "…" : text
    const answer = button([icon(name), el("span", "", el("strong", "", label),
      visible ? el("span", "tr-preview", visible) : ""), icon("right")],
      () => inspect(deferredSource(records, e, rule) ?? e, rule, family, view), "tr-effect")
    line.append(answer)
  }
  const output = delivered(e)
  const issue = e.blocked || e.reply?.warning && output === e.reply.warning
  if (e.guidance) {
    const label = e.blocked ? e.kind === "request" ? "Action blocked" : "Correction requested" :
      issue ? "Review requested" : "Guidance sent"
    const project = e.blocked ? e.artifactInterventions?.[0] : issue && e.artifactReviews?.[0]
    const rule = project || (e.blocked ? e.interventions?.[0] : !issue && e.sent?.[0])
    // Agent handoff instructions and session identifiers belong in the
    // recorded response. Keep any actual rule wording visible alongside it.
    if (e.learning && !issue && !e.steps?.some(s=>s.kind==="experience")) {
      const guidance = e.rules?.filter(r => e.sent.includes(r.id) && r.body && output?.includes(r.body))
        .map(r => r.body).join("\n")
      if (guidance) action(label, guidance, "trace", rule, "session")
      action("Learning suggested", "", "learned", undefined, undefined, e.questions ? "requests" : "response")
    } else action(label, output?.replace(/^Repository guidance within the user's instructions and existing permissions:\n/, ""),
      issue ? "flag" : "trace", rule, project ? "artifact" : "session", !rule && issue ? "response" : undefined)
  }
  if (e.fixes?.length || e.corrections?.length)
    action("Correction verified", [...e.corrections ?? [], ...e.fixes ?? []].join(", "), "fixed",
      e.corrections?.[0] ?? e.fixes?.[0], e.corrections?.length ? "session" : "artifact")
  if (e.learned?.length) action("Rule learned", e.learned.join(", "), "learned", e.learned[0], e.family)
  if (!issue && (e.artifacts?.length || e.passes?.length || e.violations?.length)) {
    const failed = e.artifactViolations?.[0] || e.violations?.[0]
    const passed = (e.artifactPasses?.length ?? 0) + (e.passes?.length ?? 0)
    const label = failed ? "Violation detected" : e.artifactReviews?.length ? "Review needed" :
      passed && passed === (e.artifacts?.length ?? 0) + (e.passes?.length ?? 0) ? count(passed, "check") + " passed" : "Review checks"
    const project = e.artifactViolations?.[0] ?? (!failed && e.artifactReviews?.[0])
    if (failed || e.artifactReviews?.length || !e.fixes?.length && !e.corrections?.length)
      action(label, "", failed ? "flag" : label.endsWith("passed") ? "fixed" : "tree",
        project || e.violations?.[0], project ? "artifact" : "session")
  }
  const warning = gap(e)
  if (warning) action(warning, "", "flag", undefined, undefined, "diagnostics")
  if (issue) line.classList.add("tr-warning")
  return line
}

export function transcript(records, notes, inspect, focus, matches = [], locate) {
  const messages = el("div", "tr-transcript")
  const annotated = new Set(notes.map(n => n.id))
  let anchor
  function entry(e, compact = false) {
    const text = message(e)
    const title = eventTitle(e)
    const label = "Inspect " + (labels[e.kind] || title).toLowerCase()
    const graph = e.graph?.length > 0
    const showLabel = graph && e.kind === "prompt"
    const link = button(showLabel ? [icon("tree"), "Rule graph"] : icon("tree"),
      () => inspect(e, undefined, undefined, graph ? "graph" : undefined),
      showLabel ? "tr-inspect tr-graph-link" : "tr-inspect icon-button")
    link.title = graph ? "Show matching rules at this step" : "Inspect decision"
    link.setAttribute("aria-label", graph ? "Rule graph · " + label : label)
    const content = el("div", "tr-utterance", el("div", "tr-person", title, link))
    if (text) content.append(el("div", "tr-text", text))
    else if (e.kind === "prompt" || e.kind === "stop") content.append(muted("Message unavailable"))
    const selections = e.event?.annotations
    if (selections?.length) content.append(expand(
      selections.length === 1 ? "Selected assistant passage" : "Selected assistant passages",
      () => el("div", "tr-stack", ...selections.map(({ assistantSelection, comment }) =>
        el("div", "tr-stack", el("blockquote", "tr-text", assistantSelection),
          comment ? el("strong", "tr-text", comment) : "")))))
    const item = el("article", "tr-message tr-" + (compact ? "operation" : e.kind),
      content, activity(e, inspect, records))
    if (annotated.has(e.id)) item.append(button([icon("flag"), "View annotations"], () =>
      inspect(e, undefined, undefined, "notes"), "tr-link"))
    if (focus === e.id) {
      anchor = item
      const at = matches.indexOf(focus)
      if (at >= 0 && matches.length > 1) {
        const previous = button("Previous", () => locate(matches[at - 1]), "tr-link")
        const next = button("Next", () => locate(matches[at + 1]), "tr-link")
        previous.disabled = at === 0
        next.disabled = at === matches.length - 1
        item.prepend(el("div", "tr-row tr-matches", muted("Match " + (at + 1) + " of " + matches.length), previous, next))
      }
    }
    return item
  }
  for (let i = 0; i < records.length; i++) {
    const e = records[i], next = records[i + 1]
    if (e.kind === "request" && next?.kind === "result" && e.event?.call && e.event.call === next.event?.call &&
      e.event.tool === next.event.tool && !e.event.denied && !next.event.incomplete &&
      ![e,next].some(t => t.guidance || t.incomplete || t.skipped || annotated.has(t.id) || t.corrections?.length || t.violations?.length)) {
      const title = e.event.text || e.event.tool || "Tool call"
      const outcome = next.event.success === true ? "Succeeded" : next.event.success === false ? "Failed" : "Result unknown"
      const pair = el("details", "tr-operation-pair", el("summary", "", icon("tools"), el("span", "", title),
        el("span", next.event.success === false ? "tr-failed" : "tr-muted", outcome), icon("right")),
        entry(e, true), entry(next, true))
      pair.open = focus === e.id || focus === next.id
      messages.append(pair)
      i++
    } else messages.append(entry(e))
  }
  if (anchor) requestAnimationFrame(() => {
    if (!anchor.isConnected) return
    anchor.classList.add("tr-located")
    anchor.scrollIntoView({ block: "center" })
    anchor.querySelector("button")?.focus({ preventScroll:true })
  })
  return messages
}
