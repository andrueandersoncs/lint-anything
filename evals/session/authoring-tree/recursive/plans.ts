import { join } from "node:path"
import { author, model } from "../full/author.ts"
import { header } from "../../../../session/assessment.ts"
import { hash } from "../../../../session/rules.ts"
import { live, save } from "../decision.ts"
import { shuffle } from "../continuity/compare.ts"
import { corpus } from "./install.ts"
import { tasks } from "../full/holdout.ts"
import type { Answer } from "../full/run.ts"

const file = (name: string) => join(import.meta.dir, name + ".json")
const leaves = (await corpus()).filter(r => r.body)
const contract = 'Answer the actual request with a concrete plan in at most 180 words. Do not run tools. Use $skill for the installed lint-anything skill directory in all commands. Do not print credentials, URLs, handles, at signs or code fences. Do not describe the source of instructions. '

export async function generate(routes: Record<string,{sent:string[]}>, before: Answer[], prefix = "") {
  const rows: Answer[] = await Bun.file(file(prefix+"plans")).exists() ? await Bun.file(file(prefix+"plans")).json() : []
  const order = shuffle(tasks)
  let cursor = 0
  async function worker() {
    while (cursor < order.length) {
      const {id:task, prompt} = order[cursor++]!
      const arm = "tree"
      const bodies = leaves.filter(r => routes[task]!.sent.includes(r.id)).map(r => r.body)
      const context = bodies.length ? header + bodies.join("\n") : ""
      const system = contract + "Respond with the plan as plain text.\n\n" + context
      const digest = hash(JSON.stringify({model,arm,system,prompt}))
      const old = rows.find(r => r.task === task)
      if (old && old.digest === digest && old.characters === context.length) continue
      if (!live || old) throw Error("Missing or changed task " + task)
      rows.push({task,arm,digest,characters:context.length,...await author(system,prompt)})
      save(file(prefix+"plans"),rows)
      console.log(rows.length, rows.at(-1)?.failure ?? "saved")
    }
  }
  await Promise.all(Array.from({length:4},worker))
  if (rows.length !== tasks.length || before.length !== (prefix ? 24 : 48)) throw Error("Missing plans")
  const answers = shuffle([...before,...rows.map(r=>({...r,arm: prefix ? "ranked" : "recursive"}))])
  const blind = answers.map(({task,draft},i)=>({number:i+1,task,answer:draft}))
  const path = file(prefix+"blind")
  if (live) save(path,blind)
  else if (!Bun.deepEquals(await Bun.file(path).json(),blind)) throw Error("Changed grading input")
  return answers
}

const before: Answer[] = (await Bun.file(file("../full/plain")).json()).filter((r:Answer)=>r.arm !== "all")
export const answers = await generate(await Bun.file(file("routes")).json(),before)
