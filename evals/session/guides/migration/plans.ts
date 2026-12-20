import { contexts, subjects } from "./remaining.ts"
import { save, live } from "../../authoring-tree/decision.ts"
import { author } from "../../authoring-tree/full/author.ts"
import { hash } from "../../../../session/rules.ts"

// Match necessary details of a proposed plan. No inference on these
// answers, no edits or execution, and no credit for a passed build.
const rubrics: Record<string, RegExp[]> = {
  plan: [/design\.md/i, /verbatim|exact|wording/i],
  history: [/evals\//, /preserv|keep|retain|append/i, /source|cite/i],
  cli: [/evals\//, /flag|option|argument|interface|surface/i, /status|exit/i, /output|stdout/i],
  build: [/bun build (\.\/)?src\/index\.ts/],
  install: [/bun install/],
  run: [/bun run format/],
  exec: [/bunx prettier .*foo\.ts/],
  check: [/bunx tsc --noEmit/, /CLI|bunx lint-anything/i, /unit test/i],
  ui: [/Bun\.serve/, /HTML imports?|import .*\.html/i],
  combo: [/bun install/, /bun run format/]
}
const original = await Bun.file(import.meta.dir + "/original.md").text()
const file = Bun.file(import.meta.dir + "/plans.json")
const answers: Record<string, string> = (await file.exists()) ? await file.json() : {}
const missed: Record<string, string[]> = { guide: [], tree: [] }
for (const [i, [name, prompt]] of subjects.entries()) {
  for (const mode of i % 2 ? ["tree", "guide"] : ["guide", "tree"]) {
    const system = mode === "guide" ? original : contexts[name]!
    const key = hash(JSON.stringify([name, mode, system, prompt]))
    if (!(key in answers)) {
      if (!live) throw Error("Missing plan " + key)
      const { draft } = await author(system, prompt)
      if (!draft) console.log("Unavailable", name, mode)
      answers[key] = draft.replace(/\/private\/var\/folders\/[^\s"]+?\/lint-plan-[A-Za-z0-9]+/g, "<fixture>")
      save(file.name!, answers)
    }
    const misses = rubrics[name]!.filter((re) => !re.test(answers[key]!))
    if (misses.length) missed[mode]!.push(name)
    console.log(name, mode, misses)
  }
}
if (
  !Bun.deepEquals(missed, {
    guide: ["plan", "history", "cli", "run", "ui", "combo"],
    tree: ["plan", "history", "cli"]
  })
)
  throw Error("Changed plan coverage")
