import { assess } from "../../../../session/assessment.ts"
import { respond } from "../../../../session/hosts.ts"
import { hash } from "../../../../session/rules.ts"
import { model } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus } from "./install.ts"
import { controls, tasks } from "./holdout.ts"

const rules = await corpus()
const focused = Bun.argv.includes("focused")
const ask = await recorded(focused ? "full/focused-scores" : "full/condition-scores")
const deliveries: Record<string,{sent:string[], matched:string[]}> = {}
for (const {id, prompt} of [...tasks,...controls.map((prompt,i)=>({id:"control-"+(i+1), prompt}))]) {
  const event = {kind:"prompt" as const, text:prompt}
  const session = hash(JSON.stringify([event]))
  const hook = {host:"claude" as const, session, event}
  const state = { events:[event], seen:[], active:[] }
  const result = await assess(hook, {session, state, id:hash(session+0), prior:[], revision:1}, rules,
    (evidence, questions) => ask(evidence,questions.map(q => {
      const i = q.instructions.indexOf(" Guidance under consideration: ")
      if (i < 0 || !q.instructions.startsWith("Match [")) return q
      if (!focused) return {...q, instructions:q.instructions.slice(0,i)}
      return {
        instructions: q.instructions.replace("Does this condition apply now?",
          "Does the current request specifically call for this procedure or an explanation of it?"),
        criteria: {
          true: "The human needs the named procedure now. Its instructions directly help perform a requested step or answer a question the human actually asked. An explanation alone never authorizes an edit.",
          false: "Merely related vocabulary or topic, a different kind of rule, a different workflow stage, a later step the human did not ask for, or a shortcut contrary to the request. Skip tangential guidance."
        }
      }
    })), model, { model, matches:new Map() })
  const response = respond(hook, result.reply) as {hookSpecificOutput?:{additionalContext?:string}}|undefined
  const text = response?.hookSpecificOutput?.additionalContext ?? ""
  const sent = rules.filter(r=>r.body && text.includes(r.body)).map(r=>r.id)
  if (!Bun.deepEquals(sent,result.observations.filter(o=>o.disclosed).map(o=>o.rule)))
    throw Error("Incomplete delivery")
  const matched = result.decisions.filter(d=>d.applicable && rules.some(r=>r.body && r.id===d.id)).map(d=>d.id)
  deliveries[id] = {sent,matched}
}
const target = import.meta.dir + (focused ? "/focused.json" : "/conditions.json")
if (live) save(target,deliveries)
else if (!Bun.deepEquals(deliveries,await Bun.file(target).json())) throw Error("Changed routing")
console.log("Verified",Object.keys(deliveries).length,focused ? "focused deliveries" : "conditions-only deliveries")
