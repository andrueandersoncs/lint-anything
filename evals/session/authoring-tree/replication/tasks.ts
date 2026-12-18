import { tasks as actions } from "./actions.ts"
import { tasks as checks } from "./checks.ts"
import { tasks as replies } from "./replies.ts"
import { tasks as pilot } from "../holdout.ts"

export const families = { actions, checks, replies }
export const tasks = Object.values(families).flat()
const unique = <T>(rows: T[]) => new Set(rows).size === rows.length
if (tasks.length !== 300 || !unique([...tasks, ...pilot].map(t => t.id)) ||
    !unique([...tasks, ...pilot].map(t => t.prompt))) throw Error("Expected 300 new practices")
for (const t of tasks) {
  if (t.traces.length !== 7 || !unique(t.traces.map(row => JSON.stringify(row.events))) ||
    t.traces.some(row => !row.events[0]?.text || row.events[0].kind !== "prompt" ||
      row.applicable !== (row.verdict !== "inapplicable")) ||
    ["pass", "violation"].some(v => t.traces.filter(row => row.verdict === v).length !== 2)) {
    throw Error("Check contrasts for " + t.id)
  }
}
export const strata = Object.entries(families).map(([name, items]) => {
  const groups = [...new Set(items.map(t => t.group))]
  if (groups.length !== 10 || groups.some(g => !g.startsWith(name + "-") ||
    !/^[a-z0-9_-]+$/.test(g) || items.filter(t => g === t.group).length !== 10))
    throw Error("Expected ten groups of ten in " + name)
  return {name, groups}
})
export const schedule = Array.from({length:10},(_,i) => strata.map(s => s.groups[i]!)).flat()
export const here = (path:string) => import.meta.dir + "/" + path
