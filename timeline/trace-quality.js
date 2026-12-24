import { el, icon } from "./dom.js"
import { button, choice, count, expand, grouped, heading, hint, listBox, muted, pair, panel, pre, row, status, subjects } from "./trace-dom.js"
import { inspector } from "./trace-inspector.js"

const key = r => r.family + "/" + r.id
const stamp = e => new Date(e.at).toLocaleDateString(undefined, { dateStyle:"medium" })
const title = r => r.id + " · " + subjects[r.family]
const openRule = (r, open) => button([r.id, icon("right")], () => open({id:r.id, family:r.family}), "tr-link")

function signals(rule, wording, conflicts) {
  const activity = rule.events.filter(e => e.host !== "helper")
  const uses = activity.filter(e => e[rule.family === "artifact" ? "artifacts" : "matched"]?.includes(rule.id))
  const labels = new Set(rule.notes.filter(a => !a.question).map(a => a.tag))
  const reasons = []
  const peers = new Set()
  for (const peer of wording ?? []) if (peer !== rule) peers.add(peer)
  if (peers.size || labels.has("duplicate") || labels.has("overlap")) reasons.push("Possible duplicates")
  if (conflicts?.size || rule.proposal?.status === "conflicted" || rule.events.some(e =>
    e.lifecycle?.some(s => s.rule === rule.id && s.action === "conflict"))) reasons.push("Conflicts")
  for (const peer of conflicts ?? []) peers.add(peer)
  if (!uses.length && activity.length) reasons.push("No observed use")
  if (labels.has("missing") || new Set(uses.map(e => e.session)).size === 1) reasons.push("Check for narrow scope")
  if (labels.has("irrelevant") || rule.notes.some(a => !a.question && a.expected === "inapplicable"))
    reasons.push("Check for overreach")
  return { rule, reasons, peers, last:uses.at(-1), first:activity[0] }
}

// Yield bounded pages without materializing a quadratic list. Small groups
// include every pair within the group. Larger groups compare the two halves.
function* pages(previews) {
  let page = []
  for (let i = 0; i < previews.length; i += 4) {
    const block = previews.slice(i, i + 4)
    for (let j = i; j < previews.length; j += 4) {
      page.push(i === j ? block : [...block, ...previews.slice(j, j + 4)])
      if (page.length === 16) {
        yield page
        page = []
      }
    }
  }
  if (page.length) yield page
}

function findings({ groups, batches, error }, open) {
  const flagged = []
  const issues = { Equivalent:"Similar principle", Conflict:"Possible conflict", "Narrow scope":"Possibly too specific" }
  let missing = 0, uncertain = 0
  for (const [b, ask] of batches.entries()) {
    for (const [q, question] of ask.questions.entries()) {
      const score = ask.scores[q]
      if (!Number.isFinite(score)) { missing++; continue }
      if (score < .8) { if (score > .2) uncertain++; continue }
      const [, issue, indices] = /^(.+?) \[([0-9,]+)\]/.exec(question.label ?? question.instructions)
      const rules = indices.split(",").map(i => groups[b][i])
      flagged.push({ issue:issues[issue], rules, b, q })
    }
  }
  const results = el("div", "tr-stack")
  if (error) results.append(hint(error))
  if (missing || uncertain) results.append(muted(count(missing,"unanswered question"), " · ", count(uncertain,"uncertain answer")))
  if (!error && !flagged.length) results.append(muted("No comparison reached a yes score of 0.8."))
  if (flagged.length) results.append(listBox(flagged, ({ issue, rules, b, q }) => {
    const links = rules.map(p => button([p.rule + " · " + subjects[p.family], icon("right")],
      () => open({ id:p.rule, family:p.family }), "tr-link"))
    return el("div", "tr-record", heading(issue), row(...links),
      expand("Inspect decision", () => inspector([batches[b]], undefined, [0,q])))
  }))
  if (batches.length) results.append(expand("All comparison questions and requests", () => inspector(batches)))
  return results
}

// Results are held only while these same records remain open. Each new
// comparison page has its own disclosure, checkbox and model request.
const comparisons = new WeakMap()
function semantic(index, rules, open, request) {
  const model = index.models?.configured
  if (!model) return hint(index.models?.unavailable || "No configured model available.")
  // Stable pages and positions after a rename, even across groups of four.
  const previews = rules.map(r => r.source.preview).filter(Boolean)
    .map(({rule,...view}) => ({key:JSON.stringify(view), preview:{rule,...view}}))
    .sort((a,b)=>a.key < b.key ? -1 : a.key > b.key ? 1 : 0).map(item=>item.preview)
  if (!previews.length) return hint("No complete active definitions are available to compare.")
  if (!comparisons.has(index)) {
    const queue = pages(previews)
    comparisons.set(index, { queue, page:queue.next().value, results:[], busy:false })
  }
  const state = comparisons.get(index)
  const box = el("div", "tr-stack")
  function render() {
    const groups = state.page
    const n = Math.ceil(previews.length / 4)
    const total = Math.ceil(n * (n + 1) / 32)
    box.replaceChildren(muted("Check matching conditions and obligations for equivalence, conflict and accidental limits. Scores of 0.8 or higher are suggestions for review. Rules stay unchanged."))
    if (previews.length < rules.length) box.append(hint(count(rules.length - previews.length, "unreadable definition") + " omitted."))
    if (groups) {
      const size = groups.reduce((sum, g) => sum + (g.length <= 4 ? g.length ** 2 : 8 * (g.length - 4)), 0)
      const consent = Object.assign(el("input", ""), { type:"checkbox" })
      const run = button(state.busy ? "Comparing…" : "Send and compare", async () => {
        if (!consent.checked || state.busy) return
        state.busy = true
        render()
        try {
          const result = await request("/traces", { action:"compareRules", consent:true, groups, model })
          state.failure = result.error ? { ...result, groups } : null
          if (!result.error) {
            state.results.push({ groups, ...result })
            state.page = state.queue.next().value
          }
        } catch (error) { state.failure = { error:error.message, batches:[], groups } }
        finally { state.busy = false; state.render() }
      }, "tr-action")
      run.disabled = true
      consent.disabled = state.busy
      consent.onchange = () => { run.disabled = !consent.checked }
      box.append(panel(heading("Rule comparison · " + (state.results.length + 1) + " of " + total),
        expand("Preview the rule text to send", () => pre([...new Set(groups.flat())].map(({rule,...text})=>text))),
        muted("Your provider may charge for this comparison (" + count(size, "question") + "). Long definitions are abbreviated. Results last until refresh."),
        el("label", "tr-checkbox", consent, "Send these rule previews to " + model + " for comparison."), run))
    } else box.append(muted(previews.length > 1 ? "Requested all pairs across " + count(previews.length,"rule") + "." :
      "Requested a scope check for one rule."))
    if (state.failure) box.append(findings(state.failure, open))
    for (const [i, result] of state.results.entries())
      box.append(heading("Comparison " + (i + 1)), findings(result, open))
  }
  state.render = render
  render()
  return box
}

export function libraryReview(index, rules, open, request) {
  const wording = r => r.source.text.replace(/^---\r?\n.*?\r?\n---(?:\r?\n|$)/s, "").replace(/\s+/g, " ").trim()
  const byText = grouped(rules, wording)
  const sessions = new Map(rules.filter(r => r.family === "session").map(r => [r.id, r]))
  const conflicts = new Map()
  for (const rule of sessions.values()) for (const id of rule.source.conflicts ?? []) {
    const peer = sessions.get(id)
    if (!peer) continue
    for (const [a,b] of [[rule,peer],[peer,rule]]) {
      if (!conflicts.has(a)) conflicts.set(a, new Set())
      conflicts.get(a).add(b)
    }
  }
  const signalsByRule = rules.map(r => signals(r, r.source.preview && byText.get(wording(r)), conflicts.get(r)))
    .sort((a,b) => (a.last?.at ?? 0) - (b.last?.at ?? 0))
  const filters = ["All active rules", ...new Set(signalsByRule.flatMap(s => s.reasons))]
  const picker = choice("Review focus", filters, filters[0], render)
  const list = el("div", "")
  function side(label, first) {
    const pick = choice(label, rules.map(r => [key(r),title(r)]), key(first), compare)
    const details = el("div", "tr-stack")
    function compare() {
      const rule = rules[pick.selectedIndex]
      details.replaceChildren(muted(rule.source.preview?.condition || "Check the active definition"),
        el("p", "tr-text", rule.summary), expand("Full definition", () => pre(rule.source.text)), openRule(rule, open))
    }
    compare()
    return panel(pick, details)
  }
  function render() {
    const rows = signalsByRule.filter(item => picker.value === filters[0] || item.reasons.includes(picker.value))
    list.replaceChildren(listBox(rows, ({rule, reasons, peers, first, last}) => {
      const seen = last ? "Last observed use " + stamp(last) : first ? "Considered since " + stamp(first) : "No retained decisions"
      const record = el("div", "tr-record", pair(openRule(rule, open), muted(seen)), muted(subjects[rule.family]),
        el("p","tr-text",rule.summary))
      if (reasons.length) record.append(row(...reasons.map(reason => status(reason))))
      if (peers.size) record.append(row(muted("Compare with"), ...[...peers].map(p => openRule(p, open))))
      return record
    }, "No matching rules."))
  }
  render()
  return el("div", "tr-stack", heading("Review rule quality"),
    rules.length > 1 ? expand("Compare definitions side by side", () =>
      el("div", "tr-split", side("First rule", rules[0]), side("Compare with", rules[1]))) : "",
    expand("Compare meanings with the decision model", () => semantic(index, rules, open, request)),
    pair(heading("Observed use"), picker),
    muted("Least recently used first. Check recent tasks before retiring a rule. A single conversation or missing activity alone cannot establish relevance."), list)
}
