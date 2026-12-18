import { el, format, icon } from "./dom.js"
import {
  button, choice, count, empty, expand, field, grouped, heading, labels, learningTitle, listBox,
  muted, pair, panel, pre, row, search, status, subjects, sum, tags
} from "./trace-dom.js"

const eventLabel = e => labels[e.kind] || e.kind
const annotationLabel = a => [a.rule, a.rule && subjects[a.family], a.question && "Question " + a.question]
  .filter(Boolean).join(" · ") || "Decision"

export function noteForm(event, rule, question, family, save, cancel) {
  const tag = choice("Assessment", tags, "irrelevant")
  const scope = choice("What the rule checks", [["", "Unspecified"], ...Object.entries(subjects)], family)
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
  return panel(pair(heading(question ? "Annotate question " + question : "Annotate decision"),
    button([icon("close"), "Cancel"], cancel, "tr-link")),
    row(field("Assessment", tag), field("What the rule checks", scope), field("Rule", id)), field("Note", note),
    pair(muted("Private to this checkout. Removing the trace removes its annotations."), send))
}

export function noteList(annotations, events, jump, remove, download) {
  const byId = new Map(events.map(e => [e.id, e]))
  return listBox(annotations.toReversed(), a => {
    const event = byId.get(a.id)
    const location = event ? button([event.title || eventLabel(event), icon("right")],
      () => jump(event.id, a.rule, a.question, a.family), "tr-link") : muted("Trace unavailable")
    return el("div", "tr-record", pair(row(status(a.tag, a.tag === "useful" ? "green" : "accent"),
      annotationLabel(a)), button("Remove", () => remove(a.key), "tr-link")),
    a.note ? el("div", "tr-text", a.note) : "", location, button("Save evaluation example", () => download(a), "tr-link"))
  }, "No saved annotations.")
}

const key = (family, id) => family + "/" + id
const line = (title, detail, open) => button([el("span", "", title), el("span", "tr-preview", detail),
  icon("right")], open, "tr-rule-line")
const entries = (items, render, none) => el("div", "tr-rule-rows", listBox(items, render, none))
const section = (title, ...content) => el("section", "tr-stack tr-rule-section", heading(title), ...content)
const breakdown = pairs => el("dl", "tr-breakdown", ...pairs.flatMap(([title, value]) =>
  [el("dt", "", title), el("dd", "", String(value))]))

// One index for the library and the review. A project check and an
// instruction can have the same name, even on a single event.
function inventory({ lifecycle, events, annotations }) {
  const rules = new Map()
  function rule(family, id) {
    const k = key(family, id)
    if (!rules.has(k)) rules.set(k, { id, family, files: [], events: [], notes: [] })
    return rules.get(k)
  }
  for (const file of lifecycle) rule(file.family, file.rule).files.push(file)
  const notes = grouped(annotations, a => a.id)
  for (const e of events) {
    const artifact = new Set(e.artifactRules ?? e.artifacts)
    const session = new Set([...(e.sessionRules ?? []), ...e.matched])
    for (const id of e.rulesTouched) {
      if (e.family === "artifact") artifact.add(id)
      else if (!artifact.has(id)) session.add(id)
    }
    for (const id of artifact) rule("artifact", id).events.push(e)
    for (const id of session) rule("session", id).events.push(e)
    for (const note of notes.get(e.id) ?? []) {
      if (!note.rule) continue
      const unique = artifact.has(note.rule) !== session.has(note.rule)
      const family = note.family || (unique && (artifact.has(note.rule) ? "artifact" : "session"))
      if (family) rule(family, note.rule).notes.push(note)
    }
  }
  for (const rule of rules.values()) {
    rule.files.sort((a,b) => b.at - a.at)
    const find = stage => rule.files.find(f => f.stage === stage)
    const active = find("active")
    const proposal = find("candidate")
    const draft = find("draft")
    rule.source = active ?? draft ?? proposal
    const body = /^---\r?\n.*?\r?\n---(?:\r?\n|$)(.*)$/s.exec(rule.source?.text)?.[1].trim()
    rule.summary = body?.split(/^Rule:\s*/im, 2).at(-1).replace(/^#+\s+/, "").split(/\n\s*\n/, 1)[0] ||
      rule.source?.condition || ""
    if (rule.summary.length > 500) rule.summary = rule.summary.slice(0, 499) + "…"
    rule.group = active ? (body === "" && rule.family === "session" ? "Conditions" : "Active rules") :
      proposal?.status === "conflicted" ? "Conflicting feedback" :
      proposal?.status === "pending" || draft && !proposal ? "Proposed rules" : "Other records"
  }
  return rules
}

const stageLabels = {
  active: "Active definition", draft: "Proposed definition", candidate: "Feedback and supporting evidence",
  "supporting cases": "Supporting case", "draft examples": "Draft examples", attempts: "Previous attempts",
  examples: "Saved examples", "draft matches": "Proposed matching examples", "match examples": "Saved matching examples"
}
function sourceFile(file) {
  let title = stageLabels[file.stage] || file.stage
  const modified = new Date(file.at).toLocaleDateString(undefined, { dateStyle: "medium" })
  if (file.stage === "review") {
    const result = file.text.trimEnd().split("\n").at(-1)
    title = result === "Verified and activated " + file.rule ? "Activation review" :
      result === "Rejected. Previous version retained." || /\nFailed draft\. Active policies retained: [^\n]+\n\n[^\n]+\s*$/.test(file.text) ?
        "Rejected draft" : "Review report"
    title += " · " + modified
  }
  if (file.support != null) title += " from " + count(file.support, "session")
  return expand(title, () => el("div", "tr-stack", muted(file.path + " · Modified " + modified), pre(file.text)))
}

const outcomes = {
  artifact: [["fixes", "Verified fix"], ["artifactInterventions", "Intervention"], ["artifactViolations", "Violation"],
    ["artifactReviews", "Review requested"], ["artifactPasses", "Passed"], ["artifacts", "Checked"]],
  session: [["repeats", "Repeated feedback"], ["corrections", "Verified correction"], ["interventions", "Intervention"],
    ["violations", "Violation"], ["passes", "Passed"], ["sent", "Guidance sent"], ["matched", "Applicable"]]
}
function activity({ family, id, events, notes, group }, jump) {
  const labels = outcomes[family]
  const observed = events.filter(e => e.host !== "helper").toReversed()
  if (!observed.length) return muted("No captured decisions for this rule.")
  const observedFor = (e, field) => e[field]?.includes(id)
  const filtered = el("div", "")
  const available = labels.filter(([field]) => observed.some(e => observedFor(e, field)))
  const picker = choice("Filter rule decisions", [["", "All decisions"], ...available], "", show)
  function show() {
    const rows = observed.filter(e => !picker.value || observedFor(e, picker.value))
    filtered.replaceChildren(entries(rows, e => {
      const detail = labels.filter(([field]) => observedFor(e, field)).map(([, label]) => label)
      if (detail.length > 1 && ["Applicable", "Checked"].includes(detail.at(-1))) detail.pop()
      return line(detail.join(" · ") || "Inspect match", e.title || eventLabel(e), () => jump(e.id, id, undefined, family))
    }, "No matching decisions."))
  }
  show()
  function ratings() {
    const byEvent = grouped(notes, a => a.id)
    const has = (e, tags) => byEvent.get(e.id)?.some(a => tags.includes(a.tag))
    const judged = observed.filter(e => byEvent.has(e.id))
    const blocked = observed.filter(e => observedFor(e, family === "artifact" ? "artifactInterventions" : "interventions"))
    return breakdown([
      [family === "session" ? "Applicable events" : "Checks run",
        observed.filter(e => observedFor(e, family === "session" ? "matched" : "artifacts")).length],
      ...(family === "session" ? [["Guidance sent", observed.filter(e => observedFor(e, "sent")).length]] : []),
      ["Events reviewed", judged.length + " / " + observed.length],
      ["Marked useful", judged.filter(e => has(e, ["useful"])).length],
      ["Marked irrelevant, duplicate or mistimed", judged.filter(e => has(e, ["irrelevant", "duplicate", "mistimed"])).length],
      ...(blocked.length ? [
        ["Interventions reviewed", blocked.filter(e => byEvent.has(e.id)).length + " / " + blocked.length],
        ["Interventions marked incorrect", blocked.filter(e => has(e, ["incorrect"])).length]
      ] : [])
    ])
  }
  return el("section", "tr-stack tr-rule-section", pair(heading("Captured decisions"), available.length ? picker : ""), filtered,
    group === "Conditions" ? "" : expand("Review counts", ratings))
}

function detail(rule, open, jump, notes, tasks) {
  const { family, id, source, files } = rule
  const content = el("div", "tr-stack")
  const active = source?.stage === "active"
  const proposal = files.find(f => f.stage === "candidate")
  const title = active ? "Active" : proposal?.status || (source?.stage === "draft" ? "Draft" : "No active file")
  const intro = section(id, muted(subjects[family] + " · " + title))
  if (rule.summary) intro.append(el("p", "tr-rule-summary", rule.summary))
  if (source?.condition && source.condition !== rule.summary)
    intro.append(row(muted("Applies when"), source.condition))
  if (source?.parents?.length) intro.append(row(muted("Matches through"),
    ...source.parents.map(parent => button(parent, () => open({ id:parent, family:"session" }), "tr-link"))))
  if (active) intro.append(sourceFile(source))
  const records = files.filter(f => f.stage !== "active")
  const helpers = rule.events.filter(e => e.host === "helper" || e.learned?.includes(id) && e.family === family)
  const learning = section("Learning and verification")
  if (records.length) learning.append(listBox(records, sourceFile))
  if (helpers.length) learning.append(expand("Recorded learning steps", () =>
    learningSteps(helpers, tasks, jump, rule)))
  if (!records.length && !helpers.length) learning.append(muted("No retained learning or review records for this rule."))
  content.append(intro, learning, activity(rule, jump))
  if (rule.notes.length) content.append(section("Saved annotations", notes(rule.notes)))
  return content
}

function learningSteps(events, tasks, jump, rule) {
  return entries(events.toReversed(), e => {
    const text = e.host === "helper" ? tasks.get(e.session) || e.rulesTouched.join(", ") || e.title : e.title
    return line(learningTitle(e), text, () => jump(e.id, rule?.id, undefined, rule?.family,
      e.host === "helper" ? "evidence" : e.offers ? "requests" : undefined))
  })
}

// Repetition and shared wording are reasons to inspect a turn. Only user
// annotations can establish whether a particular piece of guidance was useful.
function reviewGuidance({ events, annotations }, jump, open) {
  const turns = [], current = new Map()
  const notes = grouped(annotations, note => note.id)
  const hooks = events.filter(e => e.host !== "helper")
  if (!hooks.length) return empty("Capture a conversation to review guidance.")
  for (const e of hooks) {
    let turn = current.get(e.session)
    if (!turn || e.kind === "prompt" || e.kind === "start") {
      turn = { first: e, events: [], rules: new Set(), flags: new Set(), repeats: 0 }
      turns.push(turn)
      current.set(e.session, turn)
    }
    turn.events.push(e)
    for (const id of e.sent) {
      if (turn.rules.has(id)) {
        turn.flags.add("Repeated guidance")
        turn.repeats++
      }
      turn.rules.add(id)
    }
    if (turn.rules.size > 1) turn.flags.add("Multiple rules")
    if (e.overlap?.length) turn.flags.add("Same wording")
    if (e.offers) turn.flags.add("Learning offers")
    if (e.blocked) turn.flags.add("Interventions")
    for (const note of notes.get(e.id) ?? []) turn.flags.add(note.tag)
  }
  const totals = () => breakdown([
    ["Characters sent", format(sum(hooks, "guidance"))],
    ["Characters per turn", format(Math.round(sum(hooks, "guidance") / turns.length))],
    ["Learning offers", sum(hooks, "offers")], ["Repeated instructions within a turn", sum(turns, "repeats")],
    ["Interventions", hooks.filter(e => e.blocked).length],
    ["Events reviewed", hooks.filter(e => notes.has(e.id)).length + " / " + hooks.length]
  ])
  const list = el("div", "")
  const supplied = t => t.events.some(e => e.guidance)
  const filters = ["All turns", "Repeated guidance", "Same wording", "Multiple rules", "Learning offers", "Interventions", ...tags]
    .filter((label, i) => !i || turns.some(t => t.flags.has(label)))
  if (turns.some(supplied) && !turns.every(supplied)) filters.unshift("With messages")
  const picker = choice("Review turns", filters, filters[0], show)
  function show() {
    const items = turns.toReversed().filter(t => picker.value === "With messages" ? supplied(t) :
      picker.value === "All turns" || t.flags.has(picker.value))
    list.replaceChildren(entries(items, t => expand(el("div", "tr-stack",
      el("span", "tr-preview", t.first.title || eventLabel(t.first)), muted([...t.flags].join(" · "))), () => {
      const rules = new Set([...t.rules, ...t.events.flatMap(e => (e.overlap ?? []).flat())])
      const links = [...rules].map(id => button(id, () => open({id, family:"session"}), "tr-link"))
      return el("div", "tr-stack", links.length ? row(muted("Inspect rules"), ...links) : "",
        entries(t.events, e => line(e.blocked ? "Intervention" : e.guidance ? "Message sent" : eventLabel(e), e.title,
          () => jump(e.id, undefined, undefined, undefined, e.guidance ? "response" : undefined))),
        expand("Context sent", () => breakdown([
          ["Characters", format(sum(t.events, "guidance"))],
          ["Instructions", t.events.reduce((sum,e) => sum + e.sent.length, 0)], ["Learning offers", sum(t.events, "offers")]
        ])))
    }), "No turns match this filter."))
  }
  show()
  return el("div", "tr-stack", pair(heading("Review guidance"), picker), list, expand("Context across all turns", totals))
}

export function rulesView(index, target, jump, remove, download, setTarget) {
  const rules = inventory(index)
  const root = el("div", "tr-stack tr-rule-library")
  const notes = list => noteList(list, index.events, jump, remove, download)
  const all = [...rules.values()].sort((a,b) => a.id.localeCompare(b.id))
  const groups = grouped(all, r => r.group)
  const list = el("div", "tr-stack")
  const actions = row()
  const find = search("Search rules", show)
  const tasks = new Map()
  for (const e of index.events)
    if (e.kind === "prompt" && e.title && !tasks.has(e.session)) tasks.set(e.session, e.title)
  const learning = index.events.filter(e => e.offers || e.repeats?.length || e.learned?.length || e.host === "helper")
  if (learning.length)
    actions.append(button("Learning history", () => open({page:"learning"})))
  if (index.events.some(e => e.host !== "helper"))
    actions.append(button("Review guidance", () => open({page:"guidance"})))
  if (index.annotations.length)
    actions.append(button("Saved annotations", () => open({page:"notes"})))
  const library = el("div", "tr-stack", pair(row(find), actions), list)
  function show(query = "") {
    list.replaceChildren()
    for (const name of ["Conflicting feedback", "Proposed rules", "Active rules", "Conditions", "Other records"]) {
      const items = groups.get(name)?.filter(rule =>
        [rule.id, rule.summary, rule.source?.condition, subjects[rule.family]].join(" ").toLowerCase().includes(query))
      if (!items?.length) continue
      list.append(section(name, entries(items, rule => {
        const {id, family} = rule
        const ambiguous = rules.has(key(family === "artifact" ? "session" : "artifact", id))
        const label = ambiguous ? el("span", "", id, muted(subjects[family])) : id
        return line(label, rule.summary, () => open({id, family}))
      })))
    }
    if (!list.childElementCount) list.append(empty(query ? "No matching rules." : "No retained rule records or decisions."))
  }
  function open(next, initial = false) {
    setTarget(next)
    if (!next) root.replaceChildren(library)
    else {
      const back = button([icon("back"), "All rules"], () => open(), "tr-link")
      const rule = rules.get(key(next.family, next.id))
      root.replaceChildren(back, next.page === "guidance" ? reviewGuidance(index, jump, open) :
        next.page === "learning" ? section("Learning history", learningSteps(learning, tasks, jump)) :
        next.page === "notes" ? section("Saved annotations", notes(index.annotations)) :
        rule ? detail(rule, open, jump, notes, tasks) : empty("This rule is no longer available."))
    }
    if (!initial) {
      root.querySelector("button,input")?.focus({preventScroll:true})
      root.scrollIntoView({block:"start"})
    }
  }
  show()
  open(target, true)
  return root
}
