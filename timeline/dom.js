export const format = new Intl.NumberFormat("en").format
export const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format
export const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format

// Append all repository-provided content as plain text.
export function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children)
  return node
}

const paths = {
  tools: "M3 6l6 6-6 6M12 18h9",
  gear: "m10 2-.7 2.5-2 .9-2.2-1-2 3.5 1.9 1.8v2.6l-1.9 1.8 2 3.5 2.2-1 2 .9L10 20h4l.7-2.5 2-.9 2.2 1 2-3.5-1.9-1.8V9.7l1.9-1.8-2-3.5-2.2 1-2-.9L14 2ZM15 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  refresh: "M20 11a8 8 0 1 0-2 6 M20 5v6h-6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17h.01",
  close: "M6 6l12 12M6 18 18 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
  repo: "M4 18V5q0-2 2-2h13v14H6a2 2 0 0 0 0 4h13v-4M9 7v5",
  learned: "M12 2 2 7l10 5 10-5-10-5ZM5 9v7l7 4 7-4V9 M22 7v8",
  fixed: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M7.5 12l3 3 6-6",
  right: "m9 6 6 6-6 6",
  back: "M20 12H4m7-7-7 7 7 7",
  flag: "M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0",
  trace: "M2 12h5l3-8 4 16 3-8h5",
  settings: "M4 7h10m4 0h2M4 17h2m4 0h10M14 5h4v4h-4zM6 15h4v4H6z",
  compare: "M5 3v18M19 3v18M9 8h8l-3-3M15 16H7l3 3",
  tree: "M12 8v4m-7 4v-4h14v4M9 2h6v6H9zM2 16h6v6H2zM16 16h6v6h-6z",
  feedback: "M4 3h16q2 0 2 2v11q0 2-2 2H9l-6 4V5Q3 3 4 3ZM8 8h9M8 12h6",
  copy: "M8 8h12v13H8zM4 16H3V3h12v1",
  up: "M12 20V4m-6 6 6-6 6 6",
  down: "M12 4v16m-6-6 6 6 6-6"
}

export function icon(name) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  node.setAttribute("viewBox", "0 0 24 24")
  node.setAttribute("aria-hidden", "true")
  const path = document.createElementNS(node.namespaceURI, "path")
  path.setAttribute("d", paths[name])
  node.append(path)
  return node
}
