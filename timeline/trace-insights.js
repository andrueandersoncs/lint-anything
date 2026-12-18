import { el, format, icon } from "./dom.js"
import {
  button, choice, code, count, empty, expand, field, grouped, heading, hint, hosts, labels,
  listBox, muted, pair, panel, pre, row, search, stamp, statStrip, status, sum, tags
} from "./trace-dom.js"

const eventLabel = e => labels[e.kind] || e.kind
const annotationLabel = a => [a.family, a.rule, a.question ? "Batch " + a.question.replace(".", " · Question ") : ""]
  .filter(Boolean).join(" · ") || "Event"

export function noteForm(event, rule, question, family, save, cancel) {
  const tag = choice("Assessment", tags, "irrelevant")
  const scope = choice("Rule family", [["", "Unspecified"], ["session", "Session"], ["artifact", "Artifact"]], family)
  const id = el("input", "")
  id.value = rule ?? ""
  id.placeholder = "Optional rule ID"
  id.maxLength = 180
  const note = el("textarea", "")
  note.rows = 3
  note.placeholder = "What was expected here?"
  note.maxLength = 1000
  const send = button("Save annotation", async () => {
    send.disabled = true
    await save({ action: "annotate", id: event.id, rule: id.value.trim() || undefined, family: scope.value || undefined,
      question, tag: tag.value, note: note.value })
    send.disabled = false
  }, "tr-action")
  return panel(pair(heading("Annotate decision"), button([icon("close"), "Cancel"], cancel, "tr-link")),
    muted(annotationLabel({ family, rule, question }) + " · " + stamp(event.at)),
    row(field("Assessment", tag), field("Rule family", scope), field("Rule", id)), field("Note", note),
    pair(muted("Private to this checkout. Removing the trace removes its annotations."), send))
}

export function noteList(annotations, events, jump, remove, download) {
  const byId = new Map(events.map(e => [e.id, e]))
  return listBox(annotations.toReversed(), a => {
    const event = byId.get(a.id)
    const location = event ? button([code(eventLabel(event)), stamp(event.at), icon("right")],
      () => jump(event.id, a.rule, a.question, a.family), "tr-link") : muted("Trace unavailable")
    return el("div", "tr-record", pair(row(status(a.tag, a.tag === "useful" ? "green" : "accent"),
      annotationLabel(a)), button("Remove", () => remove(a.key), "tr-link")),
      a.note ? el("div", "tr-text", a.note) : "", pair(location, button("Save evaluation example", () => download(a), "tr-link")))
  }, "Annotate an event, rule or individual question to review it here.")
}

function eventCard(e, open, caption) {
  return button([pair(heading(caption || eventLabel(e)), muted(stamp(e.at))),
    el("div", "tr-preview", e.title),
    muted([hosts[e.host], codeLabel(e.session), count(e.questions, "question")].join(" · "))],
  () => open(e.id), "tr-card")
}
const codeLabel = session => session.slice(0, 8)

export function lifecycle(index, target, jump) {
  const roots = new Map()
  function add(family, id, item) {
    const key = family + "/" + id
    if (!roots.has(key)) roots.set(key, { family, id, items: [] })
    if (item) roots.get(key).items.push(item)
  }
  for (const file of index.lifecycle) add(file.family, file.rule, file)
  for (const e of index.events) {
    const families = familyRules(e)
    for (const family of ["artifact", "session"]) for (const id of families[family]) add(family, id, e)
  }
  if (!roots.size) return empty("No retained rule records or captured activity.")
  const choices = [...roots].sort(([a], [b]) => a.localeCompare(b)).map(([key, rule]) =>
    [key, rule.family + " / " + rule.id])
  const view = el("div", "tr-stack")
  const selected = target?.family + "/" + target?.id
  const picker = choice("Rule lifecycle", choices, roots.has(selected) ? selected : choices[0][0], render)
  function render() {
    const { id, family, items } = roots.get(picker.value)
    const history = items.toSorted((a, b) => a.at - b.at)
    const active = history.some(file => file.stage === "active")
    view.replaceChildren(pair(heading(id), status(active ? "Active file" : "No active file", active ? "green" : "")),
      muted("Project records use file modification times. Captured events use their original times. Missing or expired history cannot be recovered."))
    const activity = listBox(history, item => {
      if (item.stage) return el("div", "tr-record", pair(heading(item.stage), muted(stamp(item.at))),
        expand(item.path, () => pre(item.text)))
      const actions = []
      const flags = family === "artifact" ? [["artifactPasses", "Passed"], ["artifactViolations", "Violation"],
        ["artifactInterventions", "Intervention"], ["fixes", "Artifact fix"], ["artifactReviews", "Review"]] :
        [["repeats", "Repeated feedback"],
        ["sent", "Guidance sent"], ["violations", "Violation"], ["interventions", "Intervention"],
        ["corrections", "Corrected"], ["passes", "Passed"]]
      if (item.family === family && item.learned?.includes(id)) actions.push("Verified")
      for (const [field, label] of flags) {
        if (item[field]?.includes(id)) actions.push(label)
      }
      if (!actions.length && family === "session" && item.sessionRules?.includes(id))
        actions.push(item.matched.includes(id) ? "Applicable" : "Inspect matching path")
      const version = (family === "artifact" ? item.artifactVersions : item.versions)?.[id]
      if (version) actions.push("v " + version.slice(0, 8))
      return eventCard(item, eventId => jump(eventId, id, undefined, family), actions.join(" · "))
    })
    view.append(activity)
  }
  render()
  return el("div", "tr-stack", field("Rule and evidence", picker), view)
}

function familyRules(event) {
  const artifact = new Set(event.artifactRules ?? event.artifacts ?? [])
  const session = new Set([...(event.sessionRules ?? []), ...event.matched])
  for (const id of event.rulesTouched) {
    if (event.family === "artifact") artifact.add(id)
    else if (!artifact.has(id)) session.add(id)
  }
  return { artifact, session }
}

// Calls and characters are observable. Relevance is a human judgment. A
// second mention of the same rule is a review lead, never a spam verdict.
export function burden({ events, annotations }, jump, openRule) {
  if (!events.length) return empty("Capture a session to measure guidance, learning prompts and interventions.")
  const counts = new Map(), turns = [], bySession = new Map()
  const notes = grouped(annotations, a => a.id)
  for (const event of events) {
    if (event.host === "helper") continue
    let turn = bySession.get(event.session)
    if (!turn || event.kind === "prompt" || event.kind === "start") {
      turn = { first: event, events: [], ids: new Set(), repeated: 0 }
      turns.push(turn)
      bySession.set(event.session, turn)
    }
    turn.events.push(event)
    for (const id of event.sent) {
      if (turn.ids.has(id)) turn.repeated++
      turn.ids.add(id)
    }
    const families = familyRules(event)
    const annotations = notes.get(event.id) ?? []
    for (const a of annotations) if (a.rule && a.family) families[a.family].add(a.rule)
    for (const family of ["artifact", "session"]) for (const id of families[family]) {
      const key = family + "/" + id
      if (!counts.has(key)) counts.set(key, { id, family, matched: 0, sent: 0, blocked: 0, incorrect: 0,
        flagged: 0, useful: 0, rated: 0, judged: 0, opportunities: 0 })
      const c = counts.get(key)
      c.opportunities++
      c.matched += Number(family === "artifact" ? !!event.artifacts?.includes(id) : event.matched.includes(id))
      c.sent += Number(family === "session" && event.sent.includes(id))
      const intervention = (family === "artifact" ? event.artifactInterventions : event.interventions)?.includes(id)
      c.blocked += Number(!!intervention)
      const ambiguous = families.artifact.has(id) && families.session.has(id)
      const ratings = annotations.filter(a => a.rule === id && (a.family === family || !a.family && !ambiguous))
      c.rated += Number(ratings.length > 0)
      c.judged += Number(!!intervention && ratings.length > 0)
      c.incorrect += Number(!!intervention && ratings.some(a => a.tag === "incorrect"))
      c.useful += Number(ratings.some(a => a.tag === "useful"))
      c.flagged += Number(ratings.some(a => ["irrelevant", "duplicate", "mistimed"].includes(a.tag)))
    }
  }
  const hooks = events.filter(e => e.host !== "helper")
  if (!hooks.length) return empty("No captured hook events. Helper runs are excluded from turn counts.")
  const total = sum(hooks, "guidance")
  const index = []
  for (const turn of turns) {
    const { first, events: entries, repeated } = turn
    const chars = sum(entries, "guidance")
    const tags = new Set(entries.flatMap(e => (notes.get(e.id) ?? []).map(n => n.tag)))
    const overlap = entries.some(e => e.overlap?.length)
    const badges = [overlap && "Same wording", repeated && "Repeated", turn.ids.size > 1 && "Multiple rules",
      ...tags].filter(Boolean)
    index.push({ ...turn, chars, badges })
  }
  const inspect = el("div", "tr-stack")
  const filters = ["All turns", "Same wording", "Repeated", "Multiple rules", ...tags]
  const picker = choice("Review turns", filters, filters[0], show)
  function show() {
    const items = index.toReversed().filter(t => picker.value === filters[0] || t.badges.includes(picker.value))
    inspect.replaceChildren(listBox(items, ({ first, badges, chars, events: entries }) => {
      const sent = entries.reduce((total, e) => total + e.sent.length, 0)
      return expand(el("div", "tr-stack", pair(heading(first.title || eventLabel(first)), code(format(chars) + " chars")),
        muted([hosts[first.host], stamp(first.at), count(sent, "disclosure"), count(sum(entries, "offers"), "offer")].join(" · ")),
        row(...badges.map(b => status(b)))), () =>
        listBox(entries, e => eventCard(e, jump, eventLabel(e) + " · " + format(e.guidance) + " chars")))
    }, "No turns in this group."))
  }
  show()
  const ruleItems = [...counts.values()].sort((a, b) => b.flagged - a.flagged || b.sent - a.sent || b.matched - a.matched)
  const rules = el("div", "")
  function showRules(q) {
    rules.replaceChildren(listBox(ruleItems.filter(r => r.id.toLowerCase().includes(q)), r => button([
      pair(code(r.id), muted(r.family)),
      muted((r.family === "session" ? r.matched + " applicable · " + r.sent + " sent" : count(r.matched, "check")) +
        " · " + (r.blocked ? r.judged + "/" + r.blocked + " interventions rated · " + r.incorrect + " marked incorrect" : "No interventions")),
      muted(r.flagged + " flagged · " + r.useful + " useful · " + r.rated + "/" + r.opportunities + " events rated")], () => openRule(r.id, r.family), "tr-card"), "No recorded rules."))
  }
  showRules("")
  return el("div", "tr-stack",
    heading("Rule spam and context"),
    statStrip([[format(total), "characters"], [format(turns.length), "turns"], [format(Math.round(total / turns.length)), "characters per turn"],
      [format(sum(hooks, "offers")), "learning offers"], [format(sum(turns, "repeated")), "repeat disclosures"],
      [format(hooks.filter(e => e.blocked).length), "blocks"],
      [hooks.filter(e => notes.has(e.id)).length + "/" + hooks.length, "events annotated"]]),
    muted("Context includes combined guidance, blocks and warnings. Disclosures count session rules. Turns begin at prompts, startup or the first retained event. Helper runs are excluded. Same wording indicates overlapping rules with identical instructions. Trivial and unrelated are human annotations."),
    el("div", "tr-split", panel(pair(heading("By turn"), picker), inspect),
      panel(pair(heading("By rule"), search("Find a rule", showRules)),
        muted("Counts reflect captured events. Flagged means someone marked the rule irrelevant, duplicate or mistimed. Unrated events have unknown relevance."), rules)))
}
