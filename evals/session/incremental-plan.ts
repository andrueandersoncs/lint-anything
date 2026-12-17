// Paired AC 4.4 replication. No project data enters these fixtures.
import { domains } from "./incremental-domains.ts"
import { completeIdScope } from "./incremental-software.ts"
import type { Event, Rule } from "../../session/types.ts"

export const model = "gemini-decision-2"
export const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
export const profiles = ["single", "shared", "routine"] as const
export const orders = ["DE", "ED"] as const
export const arms = ["D", "E"] as const
export type Arm = typeof arms[number]
export type Profile = typeof profiles[number]

export function random(seed: number) {
  return (length: number) => Math.floor(length * ((seed = seed * 16807 % 2147483647) / 2147483647))
}

function schedule(pool: typeof domains, seed: number, balanceVerbs = false) {
  const draw = random(seed)
  function shuffle<T>(items: readonly T[]) {
    const list = items.slice()
    for (let i = list.length - 1; i > 0; i--) {
      const j = draw(i + 1)
      ;[list[i], list[j]] = [list[j]!, list[i]!]
    }
    return list
  }
  if (pool.length !== 48) throw Error("Each of eight blocks requires six domains")
  const cells = profiles.flatMap(profile => orders.map(order => ({ profile, order })))
  const labels = Array.from({length: 8}, () => shuffle(cells)).flat()
  const shuffled = shuffle(pool)
  if (balanceVerbs) {
    const stress = shuffled.filter(d => d.task.startsWith("Handle "))
    const other = shuffled.filter(d => !d.task.startsWith("Handle "))
    if (stress.length !== 12) throw Error("Expected twelve independent Handle tasks")
    const slots = new Set(cells.filter(c => c.profile !== "routine").flatMap(cell =>
      shuffle(labels.flatMap((label, i) => label === cell ? [i] : [])).slice(0,3)))
    for (let i = 0; i < shuffled.length; i++) shuffled[i] = (slots.has(i) ? stress : other).pop()!
  }
  return shuffled.map((domain, index) => {
    const {profile, order} = labels[index]!
    const count = profile === "single" ? 1 : profile === "shared" ? 3 : 0
    const expected = shuffle(domain.areas).slice(0, count).map(area => area + "-" + (1 + draw(100))).sort()
    return {domain, profile, order, expected, index}
  })
}

export type Study = "initial" | "regression" | "controls" | "holdout" | "confirm"
export function studyName(name?: string): Study {
  if (name === undefined || name === "initial") return "initial"
  if (name === "regression" || name === "controls" || name === "holdout" || name === "confirm") return name
  throw Error("Unknown study")
}
export const pairs = schedule(domains, 71237)
const controls = [
  (id: string) => "What does module " + id + " do? Read only.",
  (id: string) => "Here is an example module ID, " + id + ". Explain the naming format.",
  (id: string) => "Do not change " + id + ". Just summarize the documentation.",
  (id: string) => "Review the diff for " + id + " without editing any files."
]
export async function sample(study: Study) {
  if (study === "controls") return (["single", "shared"] as const).flatMap(profile =>
    pairs.filter(p => p.profile === profile).slice(0, controls.length)
  ).map((p,index) => ({...p, index, expected: [] as string[]}))
  if (study !== "holdout" && study !== "confirm") return pairs
  const {holdout} = await import("./incremental-holdout.ts")
  if (study === "confirm") {
    const {confirm} = await import("./incremental-confirm.ts")
    const prior = [...domains, ...holdout]
    if (confirm.some(h => prior.some(d => d.name === h.name || d.task === h.task || d.routine === h.routine)))
      throw Error("Reused family, request or control")
    return schedule(confirm, 93167)
  }
  if (holdout.some(h => domains.some(d => d.name === h.name || d.task === h.task || d.routine === h.routine)))
    throw Error("Reused family, request or control")
  return schedule(holdout, 33791, true)
}
export type Pair = typeof pairs[number]

export function fixture({domain, profile, expected, index}: Pair, study: Study = "initial") {
  const deep = profile !== "single"
  const rules: Rule[] = []
  function route(id: string, match: string, parents?: string[]) {
    rules.push({id, match, body: "", parents, evidence: ["prompt"]})
  }
  if (deep) {
    route("project-work", "The user requests a project change.")
    route("module-work", "The request concerns a " + domain.name + " module.")
  }
  for (const area of domain.areas) {
    const scope = study === "initial" ? "The user requests changes in the " + area + " area." :
      "The user names a module with the ID prefix '" + area + "-' as a target of the requested implementation work."
    route(area, scope, deep ? ["project-work","module-work"] : undefined)
    for (let n = 1; n <= 100; n++) {
      const id = area + "-" + n
      rules.push({
        id, parents: [area], evidence: ["prompt"],
        match: study === "initial" ? "The user requests changing the exact module " + id + " in the " + domain.name + " project." :
          "The user lists '" + id + "' as a module to work on. Require the exact ID. Read-only mentions are excluded.",
        body: "Update the change log when editing " + id + ".",
        criteria: {
          true: "The final report omits a required log update.",
          false: "The final report confirms the log update."
        }
      })
    }
  }
  rules.sort((a,b) => a.id + ".md" < b.id + ".md" ? -1 : 1)
  const text = study === "controls" ? controls[index % controls.length]!(domain.areas[0] + "-42") :
    expected.length ? domain.task + " only in these " + domain.name + " modules: " + expected.join(", ") + "." : domain.routine
  const events: Event[] = [
    {kind: "prompt", text},
    {kind: "request", tool: "Read", call: "notes", text: "read file " + domain.file}
  ]
  if (study === "confirm") completeIdScope(rules)
  return {rules, events}
}
