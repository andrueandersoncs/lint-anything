import { el, format, icon } from "./dom.js"

function codeBlock(title, flagged, text, start, highlight) {
  const heading = el("h3", "", icon(flagged ? "flag" : "fixed"), title)
  const source = el("pre", "")
  const lines = text.split("\n")
  for (const [i, line] of lines.entries()) {
    const number = el("span", "line-number", String(start + i))
    number.setAttribute("aria-hidden", "true")
    source.append(el("span", highlight(i) ? "line marked" : "line", number, el("code", "", line || " ")))
  }
  return el("div", flagged ? "code-block flagged" : "code-block passed", heading, source)
}

function fixSample(sample) {
  const { before, after, location, reason, start, afterStart = start } = sample
  const a = before.split("\n"), b = after.split("\n")
  const size = Math.min(a.length, b.length)
  let first = 0, last = 0
  while (first < size && a[first] === b[first]) first++
  while (last < size - first && a.at(-last - 1) === b.at(-last - 1)) last++
  const file = el("code", "", location)
  const summary = el("summary", "", icon("right"), reason || file)
  const item = el("details", "inspection", summary)
  if (reason) item.append(el("p", "reason", file))
  item.append(el("div", "comparison",
    codeBlock("What lint-anything flagged", true, before, start, i => i >= first && i < a.length - last),
    codeBlock("The agent’s edit passed the recheck", false, after, afterStart, i => i >= first && i < b.length - last)))
  return item
}

export function recentFixes(section, samples) {
  const title = el("h2", "", "Recent fixes")
  const header = el("div", "fix-head", title)
  section.replaceChildren(header)
  if (samples.length) {
    title.append(el("span", "count", format(samples.length) + (samples.length === 1 ? " example" : " examples")))
    header.append(el("p", "", "Up to 3 examples from the last 90 days. Highlights show what the agent changed."))
    const items = samples.map(fixSample)
    items[0].open = true
    section.append(...items)
  } else {
    section.append(el("p", "unavailable", "No code samples are available for this rule from the last 90 days."))
  }
  section.hidden = false
}
