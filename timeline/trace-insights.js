import { el, format, icon } from "./dom.js"
import { libraryReview } from "./trace-quality.js"
import {
  button, choice, count, empty, expand, field, grouped, heading, labels, learningTitle, listBox,
  muted, pair, panel, pre, row, search, status, subjects, sum, tags
} from "./trace-dom.js"

const eventLabel = e => labels[e.kind] || e.kind
const annotationLabel = a => [a.rule, a.rule && subjects[a.family], a.question && "Model check " + a.question]
  .filter(Boolean).join(" · ") || "Decision"

export function noteForm(event, rule, question, family, save, cancel) {
  const tag = choice("Assessment", [["unrated", "Unspecified"], ...tags], "unrated")
  const scope = choice("What the rule checks", [["", "Unspecified"], ...Object.entries(subjects)], family)
  const id = el("input", "")
  id.value = rule ?? ""
  id.placeholder = "Optional rule ID"
  id.maxLength = 180
  const expected = choice("Expected verdict", [["", "Unspecified"], ["pass", "Pass"],
    ["violation", "Violation"], ["inapplicable", "Does not apply"], ["inconclusive", "Inconclusive"]])
  const verdict = field("Expected verdict", expected)
  const assessment = choice("Intervention", [["", "Unspecified"], ["correct", "Correct"], ["incorrect", "Incorrect"]])
  const intervention = field("Intervention", assessment)
  id.oninput = scope.onchange = () => {
    verdict.hidden = !!question || !id.value.trim()
    const blocked = scope.value === "artifact" ? event.artifactInterventions : event.interventions
    intervention.hidden = verdict.hidden || !scope.value || !blocked?.includes(id.value.trim())
  }
  id.oninput()
  const note = el("textarea", "")
  note.rows = 3
  note.placeholder = "What was expected here?"
  note.maxLength = 1000
  const send = button("Save annotation", async () => {
    send.disabled = true
    await save({ action: "annotate", id: event.id, rule: id.value.trim() || undefined, family: scope.value || undefined,
      question, expected: !verdict.hidden && expected.value || undefined,
      intervention: !intervention.hidden && assessment.value || undefined, tag: tag.value, note: note.value })
    send.disabled = false
  }, "tr-action")
  return panel(pair(heading(question ? "Annotate model check " + question : "Annotate decision"),
    button([icon("close"), "Cancel"], cancel, "tr-link")),
    row(field("Assessment", tag), field("What the rule checks", scope), field("Rule", id), verdict, intervention), field("Note", note),
    pair(muted("Private to this checkout. Removing the trace removes its annotations."), send))
}

export function noteList(annotations, events, jump, remove, download) {
  const byId = new Map(events.map(e => [e.id, e]))
  return listBox(annotations.toReversed(), a => {
    const event = byId.get(a.id)
    const location = event ? button([event.title || eventLabel(event), icon("right")],
      () => jump(event.id, a.rule, a.question, a.family), "tr-link") : muted("Trace unavailable")
    return el("div", "tr-record", pair(row(a.tag === "unrated" ? "" : status(a.tag, a.tag === "useful" ? "green" : "accent"),
      annotationLabel(a)), button("Remove", () => remove(a.key), "tr-link")),
    a.expected ? muted("Expected " + a.expected) : "", a.intervention ? muted("Intervention judged " + a.intervention) : "",
    a.note ? el("div", "tr-text", a.note) : "",
    location, button("Export", () => download(a), "tr-link"))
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
    if (!rules.has(k)) rules.set(k, { id, family, files: [], events: [], notes: [], sources: new Set(), targets: new Set() })
    return rules.get(k)
  }
  for (const file of lifecycle) {
    const target = rule(file.family, file.rule)
    target.files.push(file)
    // Retirements and consolidations are recorded in the replacing rule's
    // report. Preserve the route from each affected rule to that decision.
    for (const id of file.changed ?? []) rule(file.family, id).files.push(file)
    if (file.candidate && file.candidate !== file.rule) {
      const original = rule(file.family, file.candidate)
      original.files.push(file)
      original.targets.add(target)
      if (file.text.trimEnd().endsWith("\nVerified and activated " + file.rule)) target.sources.add(original)
    }
  }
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
    rule.proposal = proposal
    const body = /^---\r?\n.*?\r?\n---(?:\r?\n|$)(.*)$/s.exec(rule.source?.text)?.[1].trim()
    rule.summary = body?.split(/^Rule:\s*/im, 2).at(-1).replace(/^#+\s+/, "").split(/\n\s*\n/, 1)[0] ||
      rule.source?.condition || ""
    if (rule.summary.length > 500) rule.summary = rule.summary.slice(0, 499) + "…"
    rule.group = active ? (body === "" && rule.family === "session" ? "Conditions" : "Active rules") :
      proposal?.status === "conflicted" ? "Conflicting feedback" :
      proposal?.status === "pending" || draft && !proposal ? "Proposed rules" : "Other records"
    if (proposal?.status === "pending" && proposal.expires <= new Date().toISOString().slice(0,10)) {
      proposal.status = "expired"
      if (!active) rule.group = "Other records"
    }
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
    title += " · " + file.rule + " · " + modified
  }
  if (file.support != null) title += " from " + count(file.support, "session")
  return expand(title, () => {
    const parts = el("div", "tr-stack")
    if (file.stage === "review") {
      const lines = file.text.trimEnd().split("\n")
      const outcome = lines.at(-1)
      const rejected = outcome === "Rejected. Previous version retained."
      const reason = rejected ? lines.slice(0, -1).findLast(line => line.trim()) : outcome
      if (reason && !(rejected && reason.includes(" | "))) parts.append(el("p", "tr-text", reason))
    }
    parts.append(muted(file.path + " · Modified " + modified), pre(file.text))
    return parts
  })
}

const outcomes = {
  artifact: [["fixes", "Verified fix"], ["artifactInterventions", "Intervention"], ["artifactViolations", "Violation"],
    ["artifactReviews", "Review requested"], ["artifactPasses", "Passed"], ["artifacts", "Checked"]],
  session: [["repeats", "Repeated feedback"], ["corrections", "Verified correction"], ["interventions", "Intervention"],
    ["violations", "Violation"], ["passes", "Passed"], ["sent", "Guidance sent"], ["matched", "Applicable"]]
}
const dated = e => new Date(e.at).toLocaleDateString(undefined, { dateStyle:"medium" })
const versionOf = (rule, event) => (rule.family === "artifact" ? event.artifactVersions : event.versions)?.[rule.id]
const applied = (rule, event) => event[rule.family === "artifact" ? "artifacts" : "matched"]?.includes(rule.id)
const negative = ["irrelevant", "duplicate", "mistimed", "unrelated", "trivial"]
function consensus(votes) {
  const distinct = new Set(votes)
  return distinct.size > 1 ? "disputed" : votes[0]
}

function activity(rule, jump) {
  const { family, id, events, notes, group } = rule
  const labels = outcomes[family]
  const observed = events.filter(e => e.host !== "helper").toReversed()
  if (!observed.length) return muted("No captured decisions for this rule.")
  const observedFor = (e, field) => e[field]?.includes(id)
  const byEvent = grouped(notes.filter(a => !a.question), a => a.id)
  const blocked = e => observedFor(e, family === "artifact" ? "artifactInterventions" : "interventions")
  // A question rating or annotation about the wording of a rule does not
  // judge a block. Keep disagreement visible rather than counting it twice.
  function outcome(e) {
    if (!blocked(e)) return
    const votes = []
    for (const a of byEvent.get(e.id) ?? []) {
      if (a.intervention) votes.push(a.intervention)
      if (["pass","inapplicable"].includes(a.expected)) votes.push("incorrect")
      if (a.expected === "violation") votes.push("correct")
    }
    return consensus(votes)
  }
  function relevance(e) {
    return consensus((byEvent.get(e.id) ?? []).flatMap(a =>
      a.tag === "useful" ? ["useful"] : negative.includes(a.tag) ? ["irrelevant"] : []))
  }
  const filtered = el("div", "")
  const available = labels.filter(([field]) => observed.some(e => observedFor(e, field)))
  const ratings = [["incorrect", "False positives"], ["disputed", "Disputed interventions"]]
    .filter(([v]) => observed.some(e => outcome(e) === v))
  const picker = choice("Filter rule decisions", [["", "All decisions"], ...available, ...ratings], "", show)
  const groups = grouped(observed, e => versionOf(rule, e) || "Unversioned")
  const versions = choice("Filter by rule version", [["", "All versions"], ...groups.keys()], "", show)
  const inspect = e => jump(e.id, id, undefined, family)
  function show() {
    const selected = groups.get(versions.value) ?? observed
    const rows = selected.filter(e => !picker.value || observedFor(e, picker.value) || outcome(e) === picker.value)
    filtered.replaceChildren(entries(rows, e => {
      const detail = labels.filter(([field]) => observedFor(e, field)).map(([, label]) => label)
      if (detail.length > 1 && ["Applicable", "Checked"].includes(detail.at(-1))) detail.pop()
      if (outcome(e)) detail.push(outcome(e))
      return line(detail.join(" · ") || "Inspect match", e.title || eventLabel(e), () => inspect(e))
    }, "No matching decisions."))
  }
  show()
  function counts(rows) {
    const interventions = rows.filter(blocked)
    const relevant = rows.filter(e => applied(rule, e))
    return breakdown([
      [family === "session" ? "Applicable events" : "Checks run", relevant.length],
      ...(family === "session" ? [["Guidance sent", rows.filter(e => observedFor(e, "sent")).length]] : []),
      ["Marked useful", relevant.filter(e => relevance(e) === "useful").length],
      ["Irrelevant, duplicate or mistimed", relevant.filter(e => relevance(e) === "irrelevant").length],
      ["Disputed relevance", relevant.filter(e => relevance(e) === "disputed").length],
      ["Relevance unknown", relevant.filter(e => !relevance(e)).length],
      ["Marked missing", rows.filter(e => byEvent.get(e.id)?.some(a => a.tag === "missing")).length],
      ...(interventions.length ? [
        ["Interventions reviewed", interventions.filter(outcome).length + " / " + interventions.length],
        ["False positives", interventions.filter(e => outcome(e) === "incorrect").length],
        ["Disputed interventions", interventions.filter(e => outcome(e) === "disputed").length]
      ] : []),
      ["Verified corrections", rows.filter(e => observedFor(e, family === "artifact" ? "fixes" : "corrections")).length]
    ])
  }
  function trend() {
    return el("div", "tr-stack", muted("Only rule ratings and explicit verdicts count. Unrated and disputed decisions stay separate."),
      listBox([...groups], ([version, rows]) => {
        const first = dated(rows.at(-1)), last = dated(rows[0])
        return panel(heading(first === last ? first : first + " – " + last), muted("Version " + version), counts(rows),
          expand("Daily results", () => listBox([...grouped(rows, dated)], ([date, items]) =>
            expand(date, () => el("div", "tr-stack", counts(items), entries(items, e =>
              line(outcome(e) || relevance(e) || eventLabel(e), e.title || eventLabel(e), () => inspect(e))))))))
      }))
  }
  return el("section", "tr-stack tr-rule-section", pair(heading("Captured decisions"),
    row(groups.size > 1 ? versions : "", available.length || ratings.length ? picker : "")),
    group === "Conditions" ? "" : expand("Quality by date and version", trend), filtered)
}

// Explain the actual eligibility rule. A sufficient number of sources
// permits verification; it does not imply that a rule is active.
function durability(file) {
  const support = (file.evidence ?? []).filter(e => e.kind === "support")
  const incidents = new Set(support.map(e => e.incident))
  if (file.status === "conflicted") return "Contrary feedback suspended this proposal."
  if (file.status === "dismissed") return "This proposal was dismissed."
  if (file.status === "expired") return "The window for collecting evidence expired."
  if (file.support == null || file.status !== "promoted" && (file.status !== "pending" || !file.expires))
    return "The available record does not establish eligibility."
  if (file.family === "session" && incidents.size !== support.length)
    return "Repeated observations of one incident cannot establish independence."
  const eligible = file.status === "promoted" ? "Qualified for verification" : "Eligible for verification"
  const independent = count(file.support, "distinct session")
  if (file.direct && support.some(e => e.origin === "live"))
    return eligible + " through a standing direction in live feedback. Support spans " + independent + "."
  if (file.support >= 2) return eligible + " through corroborating feedback from " + independent + "."
  return "Support spans " + independent + ". Evidence from two distinct sessions is required."
}

function provenance(rule, file, jump) {
  const box = el("div", "tr-stack", el("p", "tr-text", durability(file)))
  const items = file.evidence ?? []
  if (file.status === "conflicted" && !items.some(e => e.kind === "conflict"))
    box.append(muted("This record predates the link to the contrary observation. Check retained learning steps."))
  if (items.length) box.append(expand("Sources, exceptions and conflicts", () => {
    const order = [...new Set(items.map(e => e.session))]
    return listBox(items, item => {
      const record = rule.events.find(e => e.lifecycle?.some(s => s.rule === file.rule && s.family === file.family &&
        item.incident && s.incident === item.incident))
      const title = { support:"Support", exception:"Exception", conflict:"Conflict" }[item.kind]
      return el("div", "tr-record", row(status(title, item.kind === "support" ? "green" : "accent"),
        "Session " + (order.indexOf(item.session) + 1), item.origin ? muted(item.origin) : ""),
        item.scope ? el("p", "tr-text", item.scope) : "",
        record ? button(["Inspect observation", icon("right")],
          () => jump(record.id, file.rule, undefined, file.family, "evidence"), "tr-link") : "",
        expand("Source references", () => breakdown([["Session", item.session], ...(item.incident ? [["Incident", item.incident]] : [])])))
    })
  }))
  return box
}

function compareScope(rule, proposals, jump, prompts) {
  const uses = rule.events.filter(e => e.host !== "helper" && applied(rule, e)).toReversed()
  const notes = grouped(rule.notes.filter(a => !a.question), a => a.id)
  const original = panel(heading("Original request and limits"))
  const descriptions = new Set()
  for (const file of proposals) {
    const principle = /^# (.+)$/m.exec(file.text)?.[1]
    if (principle) descriptions.add(principle)
    for (const e of file.evidence ?? []) if (e.scope)
      descriptions.add(e.kind === "support" ? e.scope : (e.kind === "exception" ? "Exception · " : "Conflict · ") + e.scope)
  }
  const review = rule.files.findLast(f => f.rule === rule.id && f.correction &&
    f.text.trimEnd().endsWith("\nVerified and activated " + rule.id))
  if (review) descriptions.add(review.correction)
  if (descriptions.size) original.append(listBox([...descriptions], scope => el("p", "tr-text", scope)))
  else original.append(muted("Original feedback unavailable."))
  const condition = rule.source?.preview?.condition || rule.source?.condition
  original.append(heading("Current scope"), condition || "See the active definition", el("p", "tr-text", rule.summary))
  const usesList = panel(heading("Where it applied"), listBox(uses, e => {
    const context = prompts.get(e.id)
    const judgments = notes.get(e.id) ?? []
    const broad = judgments.some(a => a.expected === "inapplicable" || negative.includes(a.tag))
    return line(broad ? "Possible overreach" : dated(e), context || e.title || eventLabel(e),
      () => jump(e.id, rule.id, undefined, rule.family))
  }, "No retained applications."))
  return el("div", "tr-split", original, usesList)
}

function detail(rule, open, jump, notes, tasks, prompts) {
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
  const origins = [rule, ...rule.sources].filter(r => r.proposal)
  for (const origin of origins) {
    if (origin !== rule) learning.append(button(["Proposed as " + origin.id, icon("right")],
      () => open({ id:origin.id, family }), "tr-link"))
    learning.append(provenance(origin, origin.proposal, jump))
  }
  for (const target of rule.targets) learning.append(button(["Reviewed as " + target.id, icon("right")],
    () => open({ id:target.id, family }), "tr-link"))
  if (active && rule.group !== "Conditions")
    learning.append(expand("Compare the original scope with actual uses", () =>
      compareScope(rule, origins.map(r => r.proposal), jump, prompts)))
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
    const step = e.lifecycle?.findLast(s => !rule || rule.id === s.rule && rule.family === s.family)
    return line(step?.action || learningTitle(e), text, () => jump(e.id, rule?.id, undefined, rule?.family,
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
    if (!turn || e.kind === "prompt" && !e.continuation || e.kind === "start") {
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

export function rulesView(index, target, jump, remove, download, setTarget, request) {
  const rules = inventory(index)
  const root = el("div", "tr-stack tr-rule-library")
  const notes = list => noteList(list, index.events, jump, remove, download)
  const all = [...rules.values()].sort((a,b) => a.id.localeCompare(b.id))
  const groups = grouped(all, r => r.group)
  const list = el("div", "tr-stack")
  const actions = row()
  const find = search("Search rules", show)
  const tasks = new Map(), turns = new Map(), prompts = new Map()
  for (const e of index.events) {
    if (e.kind === "prompt" && (!e.continuation || !turns.has(e.session))) {
      if (e.title && !tasks.has(e.session)) tasks.set(e.session, e.title)
      turns.set(e.session, e.title)
    }
    prompts.set(e.id, turns.get(e.session))
  }
  const learning = index.events.filter(e => e.offers || e.repeats?.length || e.learned?.length || e.host === "helper")
  if (learning.length)
    actions.append(button("Learning history", () => open({page:"learning"})))
  if (groups.get("Active rules")?.length)
    actions.append(button("Review rule quality", () => open({page:"quality"})))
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
        next.page === "quality" ? libraryReview(index, groups.get("Active rules") ?? [], open, request) :
        next.page === "learning" ? section("Learning history", learningSteps(learning, tasks, jump)) :
        next.page === "notes" ? section("Saved annotations", notes(index.annotations)) :
        rule ? detail(rule, open, jump, notes, tasks, prompts) : empty("This rule is no longer available."))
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
