import { el, icon } from "./dom.js"
import { button, muted } from "./trace-dom.js"

// Only construct known elements. No HTML parsing, resource loading or
// forwarding arbitrary attributes from conversation content.
const tags = new Set("p h1 h2 h3 h4 h5 h6 em strong del code pre br hr ul ol li blockquote table thead tbody tr th td".split(" "))
function markdown(value) {
  if (typeof value === "string") return value
  const {type, props = {}} = value
  if (type === "img") return props.alt || ""
  let node = tags.has(type) ? el(type, "") : document.createDocumentFragment()
  if (type === "a" && /^https?:\/\//i.test(props.href)) {
    node = el("a", "")
    node.href = props.href
    node.rel = "noopener noreferrer"
    node.target = "_blank"
  }
  if (type === "ol" && Number.isInteger(props.start)) node.start = props.start
  if (type === "li" && typeof props.checked === "boolean") node.append(props.checked ? "☑ " : "☐ ")
  for (const child of props.children ?? []) node.append(markdown(child))
  return node
}

function prose(text) {
  return el("div", typeof text === "string" ? "read-prose read-plain" : "read-prose", markdown(text))
}

export function outcome(node) {
  if (node.retained) return "In context"
  if (node.applicable === true) return "Matched"
  if (node.source === "unavailable") return "Missing evidence"
  if (node.source === "pruned") return "Skipped"
  if (node.reason === "Explicit rule conflict") return "Conflict"
  if (node.reason === "Compatibility unconfirmed") return "Uncertain"
  if (node.reason === "Parent instruction suppressed") return "Withheld"
  return node.applicable === false ? "No match" : "Uncertain"
}

// A shared subtree expands under one parent. Show the other connections
// without implying that an excluded parent was the path to a match.
export function branches(nodes) {
  const index = new Map(nodes.map(n => [n.id, n]))
  const children = new Map()
  const shared = new Map(nodes.map(n => [n, []]))
  const priority = n => n.applicable === true || n.retained ? 2 : n.applicable == null ? 1 : 0
  const parents = new Map()
  for (const n of nodes) {
    const links = (n.parents ?? []).map(id => index.get(id)).filter(Boolean)
    parents.set(n, links.sort((a,b) => priority(b) - priority(a)))
  }
  // An uncertain condition can still lead to a definitive child match.
  // Expand its path without turning the condition itself into a match.
  const visible = new Set(nodes.filter(n => n.applicable === true || n.retained))
  for (const n of visible) {
    const parent = parents.get(n)[0]
    if (parent) visible.add(parent)
  }
  for (const n of nodes.slice().sort((a,b) => Number(visible.has(b)) - Number(visible.has(a)))) {
    const [parent, ...others] = parents.get(n)
    for (const other of others) shared.get(other).push(n)
    const id = parent?.id
    if (!children.has(id)) children.set(id, [])
    children.get(id).push({node:n, others, shared:shared.get(n), expanded:visible.has(n)})
  }
  return children
}

// All cases have the same presentation. A node can provide guidance and
// lead to more checks, even when it sits in the middle of a path.
function consequences(n, others, shared) {
  const description = el("dl", "read-definition")
  const add = (label, text) => description.append(el("dt", "", label), el("dd", "", text))
  if (n.retained) add("Established by", "Event " + n.retained)
  if (n.requires) add("Also requires", n.requires)
  if (n.instruction) add(n.sent ? "Guidance sent" : "Guidance", n.instruction)
  if (n.project) add("File check at turn end", n.project)
  if (n.enforce) add("When to check", n.enforce)
  if (n.violation) add("What counts as a violation", n.violation)
  for (const other of others) add("Also under", other.match)
  for (const child of shared) add("Shared child", child.match)
  return description
}

function ruleTree(tree) {
  if (!tree) return muted("No assessment recorded for this turn.")
  const groups = branches(tree.nodes)
  function branch(parent) {
    const list = el("ul", "read-branches")
    for (const {node, others, shared, expanded} of groups.get(parent)) {
      const matched = node.applicable === true && !node.retained
      const desc = consequences(node, others, shared)
      const kids = groups.has(node.id)
      const expandable = kids || desc.childElementCount > 0
      const line = el(expandable ? "summary" : "div", "read-node",
        expandable ? icon("right") : "", el("span", "read-name", node.match),
        el("span", "read-state", matched ? "✓ Matched" : outcome(node)))
      if (matched) line.classList.add("read-match")
      if (!expandable) {
        list.append(el("li", "", line))
        continue
      }
      const detail = el("details", "", line)
      if (desc.childElementCount) detail.append(desc)
      if (kids) detail.append(branch(node.id))
      detail.open = expanded
      list.append(el("li", "", detail))
    }
    return list
  }
  return branch(undefined)
}

export function reader(turns, focus, select) {
  const page = el("div", "read-layout")
  const thread = el("section", "read-thread")
  thread.setAttribute("aria-label", "Conversation")
  const pane = el("aside", "read-pane")
  pane.setAttribute("aria-label", "Rule tree")
  const heading = el("h2", "read-heading")
  heading.setAttribute("aria-live", "polite")
  const mobile = matchMedia("(max-width: 760px)")
  page.append(thread, pane)
  let active
  function position() {
    if (mobile.matches) active.after(pane)
    else page.append(pane)
  }
  function show(turn, article, label) {
    if (active === article) return
    active?.removeAttribute("aria-current")
    active = article
    active.setAttribute("aria-current", "true")
    heading.replaceChildren("Rules · " + label, turn.tree ? el("span", "", turn.tree.count + (turn.tree.count === 1 ? " match" : " matches")) : "")
    pane.replaceChildren(heading, ruleTree(turn.tree))
    pane.scrollTop = 0
    position()
  }
  const initial = turns.find(t => t.ids.includes(focus)) ?? turns.at(-1)
  let number = 0
  for (const turn of turns) {
    const label = turn.prompt ? "Turn " + (++number) : "Partial history"
    const article = el("article", "read-turn")
    function choose() {
      show(turn, article, label)
      select(turn.ids[0])
    }
    article.onclick = e => {
      if (!e.target.closest("a,button,summary") && !window.getSelection()?.toString()) choose()
    }
    function entry(author, message, unavailable) {
      const title = button(author, choose, "read-author")
      title.setAttribute("aria-label", author + " · " + label + " · Show matching rules")
      const block = el("div", "read-message", title)
      if (message?.question) block.append(el("blockquote", "", el("strong", "", "Agent asked"), prose(message.question)))
      for (const selection of message?.selections ?? []) {
        if (selection) block.append(el("blockquote", "", prose(selection)))
      }
      block.append(message?.text ? prose(message.text) : muted(unavailable))
      article.append(block)
    }
    entry("You", turn.prompt, "Prompt unavailable")
    for (const addition of turn.additions ?? []) entry("You", addition, "Prompt unavailable")
    if (!turn.replies.length) entry("Agent", null, "No reply recorded")
    for (const reply of turn.replies) entry("Agent", reply, "Reply unavailable")
    thread.append(article)
    if (turn === initial) show(turn, article, label)
  }
  // Observe only while the reader is mounted. On mobile the tree belongs
  // immediately below the selected turn in reading and keyboard order.
  const resize = new ResizeObserver(() => {
    if (!page.isConnected) return resize.disconnect()
    if (mobile.matches !== (pane.parentElement === thread)) position()
  })
  resize.observe(page)
  requestAnimationFrame(() => {
    if (!page.isConnected) return
    if (mobile.matches) active.scrollIntoView({block:"start"})
    else if (thread.scrollHeight > thread.clientHeight)
      thread.scrollTop = active.getBoundingClientRect().top - thread.getBoundingClientRect().top + thread.scrollTop
  })
  return page
}
