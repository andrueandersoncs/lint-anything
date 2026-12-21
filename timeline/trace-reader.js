import { el, icon } from "./dom.js"
import { button, count, muted } from "./trace-dom.js"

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
  const priority = n => n.applicable === true ? 2 : n.applicable == null ? 1 : 0
  const parents = new Map()
  for (const n of nodes) {
    const links = (n.parents ?? []).map(id => index.get(id)).filter(Boolean)
    parents.set(n, links.sort((a,b) => priority(b) - priority(a)))
  }
  // An uncertain condition can still lead to a definitive child match.
  // Expand its path without turning the condition itself into a match.
  const visible = new Set(nodes.filter(n => n.applicable === true))
  for (const n of visible) {
    const parent = parents.get(n)[0]
    if (parent) visible.add(parent)
  }
  for (const n of nodes.slice().sort((a,b) => Number(visible.has(b)) - Number(visible.has(a)))) {
    const [parent, ...others] = parents.get(n)
    const id = parent?.id
    if (!children.has(id)) children.set(id, [])
    children.get(id).push({node:n, others, expanded:visible.has(n)})
  }
  return children
}

function name(n) {
  if (n.id === "@project") return "Project work"
  if (!n.isRule && n.match) return n.match
  return n.project || n.id
}

function ruleTree(tree) {
  if (!tree) return muted("No assessment recorded for this turn.")
  const groups = branches(tree.nodes)
  function branch(parent) {
    const list = el("ul", "read-branches")
    for (const {node:n, others, expanded} of groups.get(parent)) {
      const matched = n.applicable === true
      const label = name(n)
      const desc = el("div", "read-definition")
      if (n.match && n.match !== label) desc.append(el("p", "", n.match))
      if (n.instruction) desc.append(el("p", "", n.instruction))
      if (others.length) desc.append(muted("Also under " + others.map(name).join(", ")))
      const kids = groups.has(n.id)
      const title = el("span", "read-name", label)
      const state = matched ? n.isRule ? "✓ Matched" : "✓ Met" : outcome(n)
      const expandable = kids || desc.childElementCount || label !== n.id
      const line = el(expandable ? "summary" : "div", "read-node",
        expandable ? icon("right") : "", title, el("span", "read-state", state))
      if (matched) line.classList.add("read-match")
      if (label !== n.id) title.title = n.id
      if (n.isRule) title.classList.add("read-rule")
      else title.prepend(el("small", "", "Condition"))
      if (expandable) {
        const detail = el("details", "", line)
        if (label !== n.id && !kids && !n.isRule) desc.append(muted(n.id))
        if (desc.childElementCount) detail.append(desc)
        if (kids) detail.append(branch(n.id))
        detail.open = expanded && kids
        list.append(el("li", "", detail))
      } else list.append(el("li", "", line))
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
    heading.replaceChildren("Rules · " + label, turn.tree ? el("span", "", count(turn.tree.count, "rule") + " matched") : "")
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
      for (const selection of message?.selections ?? []) {
        if (selection) block.append(el("blockquote", "", prose(selection)))
      }
      block.append(message?.text ? prose(message.text) : muted(unavailable))
      article.append(block)
    }
    entry("You", turn.prompt, "Prompt unavailable")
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
