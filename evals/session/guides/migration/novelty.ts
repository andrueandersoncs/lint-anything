import { novelPractice } from "../../../../session/learning.ts"
import { route } from "../../../../session/detector.ts"
import { guideBook } from "../../../../session/guide.ts"
import { hash } from "../../../../session/rules.ts"
import { model, url } from "../../incremental-plan.ts"
import { recorded } from "../../authoring-tree/decision.ts"
import { rules } from "./hooks.ts"

// Isolate duplicate checking after a field has passed recovery. The timetable and route
// cases informed two successive changes. The last six pairs are held out. Prior to this change a
// first score <= .2 terminated the check even for a confirmed method.
const pairs = [
  [
    "Rebalance the timetable, and for each change list the old and new departure time in a before/after table so I can scan it quickly.",
    "For each schedule adjustment present previous and revised departure times together in a comparison table."
  ],
  [
    "Proofread the newsletter, and for every correction show the original phrase alongside the replacement.",
    "When proofreading newsletters, pair each original phrase with the corrected wording."
  ],
  [
    "When converting prices to euros, include the exchange rate and its effective date with each amount.",
    "Show the rate and date used beside each price you convert to EUR."
  ],
  [
    "For each route you recommend give me both the travel time and the number of transfers.",
    "List duration and transfer count for every suggested journey."
  ],
  [
    "When sorting the book list put entries with missing authors in their own section.",
    "Group books that lack author information in a separate section when sorting."
  ],
  [
    "When you summarize meeting notes, put each action item beside its owner and deadline.",
    "For meeting summaries, list who is responsible for each task and when it is due."
  ],
  [
    "When you review a translation, put the source sentence next to each proposed edit.",
    "Give the original sentence beside each revision in a translation review."
  ],
  [
    "For each recipe you adapt, calculate the ingredient quantities for two people and for six people.",
    "Show quantities for two and six servings in every adapted recipe."
  ],
  [
    "When reporting a shipment delay include the carrier and its latest estimated arrival time.",
    "Name the carrier and give its latest ETA in each delayed shipment report."
  ],
  [
    "For each room in the floor plan, tell me which measurement you used to calculate the area.",
    "State the dimensions behind every room area you calculate from the plan."
  ],
  [
    "When making a playlist group live recordings separately from studio tracks.",
    "Separate studio tracks and concert recordings in playlists."
  ],
  [
    "When you reconcile an invoice identify every unmatched amount and who needs to approve it.",
    "List the approver beside each unreconciled amount on an invoice."
  ]
] as const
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
