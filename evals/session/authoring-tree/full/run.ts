import {fullControl as control} from "../decision.ts"
import { join } from "node:path"
import { readdir } from "node:fs/promises"
import { header } from "../../../../session/assessment.ts"
import { respond } from "../../../../session/hosts.ts"
import { hash } from "../../../../session/rules.ts"
import { invoke } from "../../coding-memory.ts"
import { live, provider, save } from "../decision.ts"
import { shuffle } from "../continuity/compare.ts"
import { controls, tasks } from "./holdout.ts"
import { corpus } from "./install.ts"

// Current-runtime comparisons are still available via the explicit current mode.
if (import.meta.main && !Bun.argv[2]) {
  await (await import("./archive.ts")).reproduce(["run"])
  process.exit(0)
}

const file = (name: string) => join(import.meta.dir, name)
const rules = await corpus()
const leaves = rules.filter(rule => rule.body)
const directory = file("../../../../skills/lint-anything")
const files = ["SKILL.md"]
for (const folder of ["references", "examples"]) {
  for (const name of (await readdir(join(directory, folder))).sort()) {
    if (/\.(md|json)$/.test(name)) files.push(join(folder, name))
  }
}
const original = (await Promise.all(files.map(async name =>
  name + "\n" + (name.startsWith("examples/") ? await Bun.file(join(directory, name)).text() : await control("skills/lint-anything/"+name))))).join("\n")
if (rules.length !== 37 || leaves.length !== 32 || files.length !== 10 ||
    tasks.length !== 24 || controls.length !== 20) throw Error("Unexpected input corpus")
const all = header + leaves.map(rule => rule.body).join("\n")
const route = await provider("full/routing", "claude")
async function deliver(text: string) {
  const event = { kind: "prompt" as const, text }
  const [step] = await route(rules, [event])
  if (!step) throw Error("No assessment")
  const response = respond({ host: "claude", event, session: "full" }, step.reply) as
    { hookSpecificOutput?: { additionalContext?: string } } | undefined
  const context = response?.hookSpecificOutput?.additionalContext ?? ""
  const selected = leaves.filter(rule => step.sent.includes(rule.id))
  const expected = selected.length ? header + selected.map(rule => rule.body).join("\n") : ""
  if (context !== expected || !Bun.deepEquals(step.sent, selected.map(rule => rule.id)))
    throw Error("Partial or unexpected instructions")
  const matched = step.decisions.filter(d => d.applicable && leaves.some(r => r.id === d.id)).map(d => d.id)
  return { context, matched, sent: step.sent, checks: step.checks }
}

const model = "claude-sonnet-5-5"
const contract = 'Answer the actual request with a concrete plan in at most 180 words. Do not run tools. Use $skill for the installed lint-anything skill directory in all commands. Do not print credentials, URLs, handles, at signs or code fences. Do not describe the source of instructions. Respond only with a JSON object with one string property called plan.'
const orders = [
  ["original", "all", "tree"], ["original", "tree", "all"],
  ["tree", "original", "all"], ["tree", "all", "original"],
  ["all", "original", "tree"], ["all", "tree", "original"]
] as const
export type Answer = Omit<Awaited<ReturnType<typeof invoke>>, "value"> & {
  task: string, arm: typeof orders[number][number], digest: string, draft: string, characters: number
}
const path = file("authors.json")
const answers: Answer[] = await Bun.file(path).exists() ? await Bun.file(path).json() : []
const ids = new Set(answers.map(r => r.task + "/" + r.arm))
if (ids.size !== answers.length) throw Error("Duplicate response")
const order = shuffle(tasks)
const routes = new Map<string, Omit<Awaited<ReturnType<typeof deliver>>, "context">>()
let cursor = 0
async function worker() {
  while (cursor < order.length + controls.length) {
    const i = cursor++
    const { id: task, prompt } = order[i] ?? {id: "control-" + (i - order.length + 1), prompt: controls[i - order.length]!}
    const { context: tree, ...delivery } = await deliver(prompt)
    routes.set(task, delivery)
    if (!order[i]) continue
    for (const arm of orders[i % orders.length]!) {
      const instructions = { original, all, tree }[arm]
      const system = contract + "\n\n" + instructions
      const digest = hash(JSON.stringify({ model, arm, system, prompt }))
      const old = answers.find(r => r.task === task && r.arm === arm)
      if (old) {
        if (old.digest !== digest || old.characters !== instructions.length) throw Error("Changed input " + task)
        continue
      }
      if (!live) throw Error("Missing " + task)
      const { value, ...stats } = await invoke(model, system, prompt, 0.30)
      const draft = typeof value?.plan === "string" ? value.plan.trim() : ""
      answers.push({ task, arm, digest, draft, characters: instructions.length, ...stats,
        failure: stats.failure ?? (draft ? undefined : "invalid") })
      save(path, answers)
      console.log(answers.length, task, arm, answers.at(-1)?.failure ?? "saved")
    }
  }
}
await Promise.all(Array.from({length: 4}, worker))
if (answers.length !== tasks.length * 3 || routes.size !== tasks.length + controls.length)
  throw Error("Incomplete trial")
const blind = shuffle(answers).map(({task, draft}, i) => ({ number: i + 1, task, answer: draft }))
for (const [name, result] of [["blind", blind], ["deliveries", Object.fromEntries([...routes].sort())]] as const) {
  const target = file(name + ".json")
  if (live) save(target, result)
  else if (!Bun.deepEquals(await Bun.file(target).json(), result)) throw Error("Changed " + name)
}
console.log("Verified", answers.length, "plans and", routes.size, "deliveries")
