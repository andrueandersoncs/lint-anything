// Inspect the decisions behind missed and unwanted disclosures. The scoring
// run (stages.ts) remains authoritative. This script only replays saved data.
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { matches, type Match } from "../../../../session/engine.ts"
import { advance, clean, type State } from "../../../../session/state.ts"
import { model } from "../../incremental-plan.ts"
import { live, recorded } from "../decision.ts"
import { corpus as release } from "../release/install.ts"
import { corpus, role } from "./install.ts"
import { studies } from "./stages-plan.ts"
import { transfer } from "./stages-transfer.ts"

if (live) throw Error("Only recorded runs can be inspected")
const graphs = { release: await release(), candidate: await corpus() }
type Row = { matched: string[], delivered: { id: string, timing: string }[], missing: string[] }
type Trial = { id: string, arm: keyof typeof graphs, rows: Row[] }
for (const [prefix, traces] of [["stages", studies], ["stages-transfer", transfer]] as const) {
  const ask = await recorded("progressive/" + prefix + "-scores")
  const { trials }: { trials: Trial[] } = await Bun.file(import.meta.dir + "/" + prefix + "-results.json").json()
  for (const { id, arm, rows } of trials) {
    const rules = graphs[arm]
    const state: State = { active: [], seen: [], events: [] }
    const incremental = { model, matches: new Map<string, number>() }
    const router = withCompatibility(ask, model, new Map())
    await reviewCompatibility(rules, router)
    const { steps } = traces.find(s => s.id === id)!
    for (const [i, step] of steps.entries()) {
      if (step.event.kind === "prompt") incremental.matches.clear()
      advance(state, clean(step.event))
      const graph = new Map<string, Match>()
      const actual = await matches(rules, state.events, router, { graph, incremental })
      const row = rows[i]!
      const selected = rules.filter(r => r.body && actual.get(r.id)).map(r => r.id)
      if (!Bun.deepEquals(selected, row.matched)) throw Error("Changed matches " + id)
      const inspect = new Set<string>()
      function add(name: string) {
        if (inspect.has(name)) return
        for (const p of rules.find(r => r.id === name)!.parents ?? []) add(p)
        inspect.add(name)
      }
      for (const missing of row.missing) {
        const target = missing === "la-session-prepare" && arm === "release" ? "la-session-review" : missing
        for (const r of rules) if (role(r.id) === target) add(r.id)
      }
      for (const d of row.delivered) if (!["onTime", "optional"].includes(d.timing)) add(d.id)
      if (!inspect.size) continue
      console.log(arm, id, i + 1)
      for (const name of inspect) {
        const m = graph.get(name)!
        console.log(" ", name, m.score?.toFixed(3) ?? m.source, m.reason ?? "",
          m.compatible !== undefined ? "compatibility " + m.compatible.toFixed(3) : "")
      }
    }
  }
}
