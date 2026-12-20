import { novelPractice } from "../../../../session/learning.ts"
import { route } from "../../../../session/detector.ts"
import { guideBook } from "../../../../session/guide.ts"
import { hash } from "../../../../session/rules.ts"
import { model, url } from "../../incremental-plan.ts"
import { recorded } from "../../authoring-tree/decision.ts"
import { pairs } from "./pairs.ts"
import { rules } from "./hooks.ts"

// Isolate duplicate checking after a field has passed recovery. The timetable and route
// cases informed two successive changes. The last six pairs are held out. Prior to this change a
// first score <= .2 terminated the check even for a confirmed method.
const archived = await Bun.file(import.meta.dir + "/../desktop-scores.json").json()
const ask = await recorded("../guides/migration/novelty")
const original = guideBook(await Bun.file(import.meta.dir + "/prior-novelty.md").text())
const active = rules.filter((r) => r.criteria)
const failures: string[] = []
for (const [i, [human, duplicate]] of pairs.entries()) {
  for (const covered of [false, true]) {
    const known = [...active.map((r) => r.body)]
    if (covered) known.splice(active.filter((r) => r.id < "existing").length, 0, duplicate)
    const calls: number[][] = []
    let input = ""
    const after = await novelPractice(
      human,
      known,
      async (evidence, questions) => {
        if (!calls.length) input = evidence
        const key = hash(
          JSON.stringify({ model, url, evidence, questions: questions.map((q) => ({ type: "noul", ...q })) })
        )
        if (i === 0 && !archived[key]) throw Error("Missing original hook decision " + key)
        const scores = archived[key]?.scores ?? (await ask(evidence, questions))
        calls.push(scores)
        return scores
      },
      [],
      true
    )
    const score = calls[0]![0]!
    let j = 0
    const prior = await route(
      "novelty",
      async () => calls[j++]!,
      { turn: input },
      ["confirmed"],
      undefined,
      original
    )
    if (prior.has("narrow")) throw Error("Historical comparison needs an overlap check")
    const before = prior.has("invite")
    if (before !== (!covered && ![0, 3, 9].includes(i))) throw Error("Changed baseline " + i)
    console.log(i, covered ? "known" : "new", score, before, after, calls.length)
    if (after === covered) failures.push(i + " " + covered)
  }
}
if (failures.length) throw Error("Novelty errors " + failures)
