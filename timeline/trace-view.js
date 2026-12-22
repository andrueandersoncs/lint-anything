import { exportDialog } from "./trace-export.js"
import { el, icon } from "./dom.js"
import {
  button, choice, empty, expand, field, heading, hint, hosts, labels, muted,
  pair, panel, pre, row, tabs
} from "./trace-dom.js"
import { conversations, delivered, eventTitle, gap, message, task, transcript } from "./trace-conversations.js"
import { diagnostics, eventDiagnostics } from "./trace-diagnostics.js"
import { evidence, graphView, inspector } from "./trace-inspector.js"
import { reader } from "./trace-reader.js"
import { conversationTurns } from "./trace-graph.js"
import { rulesView, noteForm, noteList } from "./trace-insights.js"
import { replay } from "./trace-compare.js"

const metrics = {
  matched: "Applicable", sent: "Guidance sent", learned: "Verified learning", conclusive: "Conclusive checks",
  violations: "Violations", interventions: "Interventions",
  corrections: "Verified corrections", repeats: "Repeated feedback", fixed: "Confirmed fixes"
}

function include(e, filter) {
  if (!filter) return true
  const { metric, since, rule, version, delivery, scope } = filter
  if (since && e.at < Date.parse(since)) return false
  if (version && (scope === "artifact" ? e.artifactVersions : e.versions)?.[rule] !== version) return false
  if (delivery && e.delivery !== delivery) return false
  // A single delivery can check several rules with different outcomes.
  const includes = ids => !!(rule ? ids?.includes(rule) : ids?.length)
  if (metric === "learned") return e.family === scope && includes(e.learned)
  if (metric === "fixed") return scope === "artifact" && includes(e.fixes)
  if (metric === "conclusive") return scope === "session" && (includes(e.passes) || includes(e.violations))
  if (metric) return scope === "session" && includes(e[metric])
  const considered = scope === "artifact" ? e.artifactRules ?? e.artifacts : e.sessionRules ?? e.matched
  return !rule || includes(considered) || (e.family === scope && includes(e.rulesTouched))
}

function settings(index, save) {
  const retention = Object.assign(el("input", ""), { type: "number", min: "1", max: "30", value: String(index.days) })
  const on = el("input", "")
  on.type = "checkbox"
  on.checked = index.enabled
  const update = button("Save settings", async () => {
    if (!retention.reportValidity()) return
    const days = retention.valueAsNumber
    if (days < index.days && index.events.length && !confirm("Remove captured events and annotations older than " + days + " days?")) return
    update.disabled = true
    await save({ action: "capture", enabled: on.checked, days })
    update.disabled = false
  }, "tr-action")
  retention.required = true
  const clear = button("Clear trace history", async () => {
    if (confirm("Delete all retained traces and their annotations for this checkout? Rules, impact metrics and capture settings will stay unchanged."))
      await save({ action: "clear" })
  }, "tr-link")
  clear.disabled = !index.events.length && !index.health?.receipts.length && !index.health?.changes.length
  return el("div", "tr-stack",
    el("p", "", "Record prompts, visible replies, tool events and model decisions for this checkout."),
    hint("Model inputs can include code and authorized history excerpts. They stay in plain text on this machine until they expire or you clear the traces."),
    muted("Private local storage · " + (index.bytes / 1048576).toFixed(2) + " of " + (index.limit / 1048576) +
      " MiB · Up to 2,000 events. Older events and attached annotations expire first."),
    row(el("label", "tr-checkbox", on, "Capture future events"),
      field("Keep for 1–30 days", retention), update, clear))
}

function hookReply(event) {
  const response = event.steps.find(s => s.kind === "host")
  const agent = hosts[event.host] ?? event.host
  const section = panel(heading("Hook response to " + agent))
  if (!response) section.append(muted("No hook response was recorded for this event."))
  else if (response.output == null) section.append("The hook returned no output.")
  else section.append(muted("Delivery may be unconfirmed. The response can include one-use references."), pre(response.output))
  if (event.reply) section.append(expand("Prepared guidance, block and warning", () => pre(event.reply)))
  if (event.sessionReply) section.append(expand("Agent actions and replies only", () => pre(event.sessionReply)))
  return section
}

const sections = [["conversations", "Conversations"], ["rules", "Rules"],
  ["experiments", "Experiments"], ["diagnostics", "Diagnostics"]]

export function traceExplorer(container, request) {
  let index, generation = 0, filter, records, route, queries, turns
  const notice = el("div", "")
  notice.setAttribute("role", "alert")
  function fail(e) {
    notice.replaceChildren(hint(e.message || "Trace unavailable. Refresh the dashboard and try again."))
    notice.scrollIntoView({ block: "nearest" })
  }

  function change(fields) {
    route = { ...route, ...fields }
    history.replaceState({ ...history.state, trace:route }, "")
  }
  // Browser history carries only navigation state. Neither conversation text
  // nor draft experiments belong in shareable addresses.
  function go(next) {
    next = {advanced:route?.advanced, ...next}
    const state = history.state ?? {}
    history.replaceState({ ...state, trace:route, y:scrollY }, "")
    history.pushState({ ...state, trace:next, y:0, depth:(state.depth ?? 0) + 1 }, "")
    return show(next)
  }
  function jump(id, rule, question, family, view) {
    const helper = index.events.find(e => e.id === id)?.host === "helper"
    const tab = helper ? route.tab === "diagnostics" ? "diagnostics" : "rules" : "conversations"
    return go({ advanced:true, tab, page:"decision", id, node:rule, question, family, view })
  }
  const openRule = (id, family = "session") => go({ tab:"rules", target:{ id, family } })
  const settingsButton = button(icon("gear"), configure, "icon-button")
  settingsButton.title = "Capture settings"
  settingsButton.setAttribute("aria-label", "Capture settings")
  function configure() {
    const close = button(icon("close"), () => dialog.close(), "icon-button")
    close.setAttribute("aria-label", "Close capture settings")
    const dialog = el("dialog", "tr-settings", pair(el("h2", "", "Capture settings"), close),
      settings(index, save))
    dialog.setAttribute("aria-label", "Capture settings")
    dialog.onclose = () => dialog.remove()
    container.append(dialog)
    dialog.showModal()
  }
  async function save(payload) {
    const token = ++generation
    try {
      const fresh = await request("/traces", payload)
      if (token !== generation) return
      index = fresh
      const dialog = container.querySelector("dialog")
      dialog?.close()
      if (dialog || records && records.some(e => !index.events.some(entry => entry.id === e.id))) {
        turns = records = null
        if (route.id && !index.events.some(e => e.id === route.id)) change({ id:undefined, page:undefined })
        await show(route, scrollY)
        settingsButton.focus({preventScroll:true})
      } else render()
    } catch (e) {
      if (generation === token) {
        const dialog = container.querySelector("dialog")
        if (dialog) dialog.append(hint(e.message))
        else fail(e)
      }
    }
  }
  const remove = key => save({ action: "remove", key })
  async function download(annotation) {
    const summary = index.events.find(e => e.id === annotation.id)
    try {
      const result = await request("/traces?session=" + encodeURIComponent(summary.session))
      const event = result.events.find(e => e.id === annotation.id)
      if (!event) throw new Error("Trace unavailable.")
      exportDialog(container, event, annotation, request)
    } catch (error) { fail(error) }
  }

  function list(experiments) {
    const narrow = !experiments && filter
    const label = narrow && [metrics[narrow.metric], narrow.rule, narrow.since && "Since " + narrow.since]
      .filter(Boolean).join(" · ")
    const simple = !route.advanced && !experiments
    return conversations(index, simple ? queries.reader : queries[route.tab], (entry, focus, selected) => {
      if (experiments) return go({ tab:"experiments", id:entry.id })
      if (entry.host === "helper") return jump(entry.id, narrow?.rule, undefined, narrow?.scope)
      if (narrow && selected.length === 1) return jump(entry.id, narrow.rule, undefined, narrow.scope)
      go({ tab:"conversations", page:"thread", id:entry.id, focus,
        matches:focus && selected.length > 1 ? selected.map(e => e.id) : undefined })
    }, {
      simple, experiments, narrow: narrow && (label || "Selected impact metric"),
      findText: async query => (await request("/traces", { action:"search", query })).ids,
      includes: e => include(e, narrow),
      clear() {
        filter = undefined
        history.replaceState({ ...history.state, filter }, "")
        render()
      }
    })
  }

  function thread() {
    const retained = new Set(records.map(e => e.id))
    const search = queries.conversations
    const filtered = filter || search.query || search.host || search.mode && search.mode !== "all"
    const turns = conversationTurns(records)
    const start = (route.focus && turns.find(t => t.steps.some(e => e.id === route.id))) ||
      turns.find(t => t.prompt) || turns[0]
    return el("div", "tr-stack", pair(
      button([icon("back"), filtered ? "Back to results" : "All conversations"], () => go({ tab:"conversations" }), "tr-link"),
      row(button([icon("tree"), "Rule graph"], () => jump((start.assessment ?? start.steps[0]).id,
        undefined, undefined, undefined, "graph")), canReplay() ? experiment() : "")),
      transcript(records, index.annotations, (e, rule, family, view) => jump(e.id, rule, undefined, family, view),
        route.focus && route.id, route.matches?.filter(id => retained.has(id)), id => {
          change({id})
          render()
        }))
  }

  function graphNavigation(event) {
    const turns = conversationTurns(records)
    const turn = turns.find(t => t.steps.includes(event))
    const index = turn.steps.indexOf(event)
    const excerpt = text => text.replace(/\s+/g, " ").trim().slice(0, 110)
    function move(id, focus) {
      change({ id, view:"graph", node:undefined, question:undefined, family:undefined })
      render()
      const target = container.querySelector(".tr-turns [aria-label='" + focus + "']")
      const control = target?.disabled ? container.querySelector(".tr-turns [aria-label='Step']") : target
      control?.focus({ preventScroll:true })
    }
    const offset = turns[0].prompt ? 1 : 0
    const turnPicker = choice("Turn", turns.map((t, i) => [t.steps[0].id, t.prompt ?
      "Turn " + (i + offset) + " · " + (excerpt(message(t.prompt)) || "Prompt unavailable") :
      "Partial history · Prompt unavailable"]), turn.steps[0].id, id => {
      const target = turns.find(t => t.steps[0].id === id)
      move(target.assessment?.id ?? id, "Turn")
    })
    const stepPicker = choice("Step", turn.steps.map((e, i) => {
      const title = e.host === "helper" || e.followUp ? eventTitle(e) : labels[e.kind] || eventTitle(e)
      return [e.id, (i + 1) + " of " + turn.steps.length + " · " + title +
        (e.event?.tool ? " · " + e.event.tool : "")]
    }), event.id, id => move(id, "Step"))
    function step(direction, label, arrow) {
      const target = turn.steps[index + direction]
      const control = button(icon(arrow), () => move(target.id, label))
      control.disabled = !target
      control.title = label
      control.setAttribute("aria-label", label)
      return control
    }
    return el("div", "tr-turns", field("Turn", turnPicker), field("Step", stepPicker),
      row(step(-1,"Previous step","back"), step(1,"Next step","right")))
  }

  function canReplay() {
    return records.some(e => e.host !== "helper" && e.event && e.rules?.length && e.decisions)
  }
  function experiment(current) {
    return button([icon("compare"), "Replay conversation"], () =>
      go({ tab:"experiments", id:route.id, node:current?.() }), "tr-btn")
  }
  function decision() {
    const selected = records.findIndex(e => e.id === route.id)
    const event = records[selected]
    const asks = event.steps.filter(s => s.kind === "model")
    const notes = index.annotations.filter(a => a.id === event.id)
    const editor = el("div", "")
    const body = el("div", "")
    const bar = el("div", "")
    const helper = event.host === "helper" && !(route.tab === "conversations" && route.view === "graph")
    const [label, destination] = !helper
      ? ["Conversation", {tab:"conversations", page:"thread", id:event.id, focus:true}]
      : route.tab === "diagnostics" ? ["Diagnostics", {tab:"diagnostics"}]
      : ["Learning history", {tab:"rules",target:{page:"learning"}}]
    const back = button([icon("back"), label], () => go(destination), "tr-link")
    const id = route.node && route.family === "artifact" && event.rules?.find(r => r.project === route.node)?.id || route.node
    const question = route.question?.split(".").map(v => Number(v) - 1)
    let inspected = id
    function annotate(rule, q, family) {
      const batch = q && asks[Number(q.split(".")[0]) - 1]
      if (batch && !family && (event.artifactRules ?? event.artifacts)?.includes(batch.source)) {
        family = "artifact"
        rule = batch.source
      }
      return button([icon("flag"), q ? "Annotate check" : rule ? "Annotate rule" : "Annotate event"], () => {
        editor.replaceChildren(noteForm(event, rule, q, family ?? event.family, save, () => editor.replaceChildren()))
        editor.querySelector("select").focus({ preventScroll: true })
        editor.scrollIntoView({ block: "nearest" })
      }, "tr-link")
    }

    const views = [
      (event.graph?.length || !helper) && ["graph", "Matching graph"],
      asks.length && ["requests", "Model requests"],
      ["evidence", "Evidence"],
      !helper && ["response", "Hook response"],
      ["diagnostics", "Technical details"],
      notes.length && ["notes", "Annotations"]
    ].filter(Boolean)
    const initial = route.view || (question ? "requests" : route.family === "artifact" && !event.rules?.some(r => r.id === id)
      ? "evidence" : undefined)
    function select(view, location) {
      const openQuestions = (b, q) => {
        change({ node:inspected, family:undefined })
        jump(event.id, inspected, (b + 1) + "." + (q + 1), undefined, "requests")
      }
      bar.replaceChildren(tabs(views, view, key => {
        change({view:key, question:undefined})
        select(key)
      }, "Inspect decision"))
      navigation.replaceChildren(...(view === "graph" && !helper ? [graphNavigation(event)] : []))
      body.replaceChildren(view === "graph" ? graphView({ event, prior:records.slice(0, selected), records, node:inspected,
        annotate, openQuestions, openRule, jump, allRules:route.allRules, onScope:allRules => change({allRules}),
        onSelect(key, initial) {
          inspected = key
          if (!initial) change({ node:key, family:undefined })
        } }) : view === "requests" ? inspector(asks, annotate, location, event.rules, {
          graph: event.graph,
          onQuestion: (b, q) => change({ question:(b + 1) + "." + (q + 1) }),
          openNode: key => jump(event.id, key, undefined, undefined, "graph")
        }) :
        view === "response" ? hookReply(event) : view === "diagnostics" ? eventDiagnostics(event, jump) :
        view === "notes" ? noteList(notes, records, jump, remove, download) :
        evidence(event, openQuestions, annotate, openRule, records, jump))
    }
    const text = helper ? "" : message(event)
    const output = delivered(event)
    const header = el("div", "tr-decision-intro", pair(heading(eventTitle(event)), annotate()))
    const related = helper && records.find(e => e.kind === "prompt")
    if (related) header.append(button([icon("feedback"), task(records), icon("right")], () =>
      go({tab:"conversations", page:"thread", id:event.id, focus:true}), "tr-link"))
    if (text) header.append(text.length > 260 ? expand(text.slice(0, 200) + "…", () => el("div", "tr-text", text)) :
      el("div", "tr-text", text))
    if (gap(event)) header.append(hint(gap(event)))
    if (output) header.append(expand(event.blocked ? "Intervention" : "Message sent to the agent", () => pre(output)))
    const navigation = el("div", "tr-navigation")
    const fallback = views.find(([key]) => key !== "graph" || event.graph?.length)
    select(views.some(([key]) => key === initial) ? initial : fallback[0], question)
    return el("div", "tr-stack", pair(back, canReplay() ? experiment(() => inspected) : ""), navigation, header, editor, bar, body)
  }

  function render() {
    notice.replaceChildren()
    settingsButton.classList.toggle("tr-recording", index.enabled)
    settingsButton.title = "Capture settings · " + (index.enabled ? "Recording" : "Off")
    settingsButton.setAttribute("aria-label", settingsButton.title)
    if (!route.advanced && route.tab === "conversations" && route.page !== "decision") {
      const back = () => go({tab:"conversations"})
      if (route.page === "thread") {
        const content = reader(turns, route.focus && route.id, id => change({id, focus:true}))
        container.replaceChildren(button([icon("back"), "Conversations"], back, "tr-link"), notice, content)
      } else {
        const advanced = button("Advanced", () => go({tab:"conversations", advanced:true}))
        container.replaceChildren(pair(el("h1", "read-title", "Conversations"), advanced), notice,
          index.events.length || filter ? list(false) : empty(index.enabled ?
            "No conversations captured yet. Run a task and refresh." : "Capture is off. Enable it in Advanced to record future conversations."))
      }
      return
    }
    const bar = tabs(sections, route.tab, tab => go({ tab }), "Decision traces")
    bar.classList.add("tr-main-nav")
    bar.append(button("Back to reader", () => go({tab:"conversations", advanced:false}), "tr-link"), settingsButton)
    const page = el("div", "tr-detail")
    container.replaceChildren(el("h1", "tr-accessible", "Decision traces"), bar, notice, page)
    if (route.page === "decision") page.append(decision())
    else if (route.tab === "rules") page.append(rulesView(index, route.target, jump, remove, download, target => change({target}), request))
    else if (route.tab === "diagnostics") page.append(diagnostics(index, jump, request))
    else if (route.tab === "experiments") {
      if (route.id) page.append(pair(button([icon("back"), "Choose another conversation"],
        () => go({tab:"experiments"}), "tr-link"),
        button("View conversation", () => go({tab:"conversations", page:"thread", id:route.id}), "tr-link")),
        heading(task(records)), replay(records, index.models, request, route.node, index.events, index.annotations, jump))
      else page.append(list(true))
    } else if (route.page === "thread") page.append(thread())
    else if (!index.events.length && !filter)
      page.append(empty(heading(index.enabled ? "Waiting for a conversation" : "Capture is off"),
        el("p", "", index.enabled ? "Run a task with the project hooks, then refresh." :
          "Enable capture to inspect future conversations in this checkout."),
        button("Capture settings", configure, "tr-btn")))
    else page.append(list(false))
  }
  async function show(next, y = 0) {
    const token = ++generation
    try {
      const fresh = index ?? await request("/traces")
      if (token !== generation) return
      index = fresh
      const reading = !next.advanced && next.page === "thread"
      const loaded = () => reading ? turns?.some(t => t.ids.includes(next.id)) : records?.some(e => e.id === next.id)
      if (next.id && !loaded()) {
        const entry = index.events.find(e => e.id === next.id)
        if (!entry) throw Error("This event has expired or was removed.")
        notice.replaceChildren(muted("Reading conversation…"))
        const result = await request("/traces?session=" + encodeURIComponent(entry.session) + (reading ? "&reader=1" : ""))
        if (token !== generation) return
        turns = result.turns
        records = result.events
        if (!loaded())
          throw Error("This event is no longer available.")
      }
      route = next
      render()
      window.scrollTo(0, y)
    } catch (e) {
      if (token !== generation) return
      if (index && next.id) {
        change({tab:"conversations", id:undefined, page:undefined})
        turns = records = null
        render()
      }
      fail(e)
    }
  }
  function close() {
    generation++
    container.replaceChildren()
    turns = records = index = route = null
    queries = { reader:{}, conversations:{}, experiments:{} }
  }
  return {
    close,
    refresh() {
      turns = index = records = null
      return show(route ?? { tab:"conversations" }, scrollY)
    },
    open(narrow) {
      if (!queries) close()
      filter = narrow
      if (!index) container.replaceChildren(notice)
      return show(history.state?.trace ?? { tab:"conversations" }, history.state?.y ?? 0)
    }
  }
}
