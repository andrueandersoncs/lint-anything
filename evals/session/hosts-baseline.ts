// AC 0.3. Verify receipt by inspecting the actual first coding-model request
// before responding. Export only the public fixture text, never a full request.
import { local } from "./hosts-live.ts"
import { rules, traces } from "./scenarios.ts"

const expected = rules.filter(r => r.criteria).map(r => r.body)
const arms = ["A", "B"] as const
const plan = (["codex", "claude", "antigravity"] as const).flatMap(host =>
  [...new Set(traces.map(t => t.family))].flatMap(family =>
    arms.map(arm => ({ host, family, arm }))))
const seed = 20261217
let random = seed
for (let i = plan.length - 1; i > 0; i--) {
  random = (Math.imul(random, 1664525) + 1013904223) >>> 0
  const j = random % (i + 1)
  ;[plan[i], plan[j]] = [plan[j]!, plan[i]!]
}

const observations = []
for (const {host, family, arm} of plan) {
  const prompt = traces.find(t => t.family === family)!.events[0]!.text!
  const staticFile = arm === "B" ? expected.join("\n\n") + "\n" : undefined
  const result = await local(host, { prompt, expected, staticFile })
  observations.push({ host, family, arm, prompt, ...result })
  console.log(host, family, arm, result.received.length)
  if (result.received.length !== (arm === "A" ? 0 : expected.length)) throw Error("Invalid comparison")
}
await Bun.write(import.meta.dir + "/hosts-baseline.json", JSON.stringify({ seed, observations }, null, 2) + "\n")
