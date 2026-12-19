// Check the inactive revised enforcement criterion against a new author's
// blind cases. Keep peer differences, silence and abstentions visible.
import { archived as loadRules } from "./contrast/graph.ts"
import { parseRule } from "../../../../session/rules.ts"
import { exercise, preflight, report, separate } from "../../regression/journeys.ts"
import { model } from "../../incremental-plan.ts"
import { recorded } from "../decision.ts"
import { journeys, ids, enforcement } from "./journeys.ts"
import { cases } from "./cases.ts"

const text = await Bun.file(import.meta.dir + "/draft/eval-enforcement.md").text()
if (new Bun.CryptoHasher("sha256").update(text).digest("hex") !==
    "f2968d6b6a9dfe8d126b5e60b800143afce3d6f9e9afd550fda594393dd6a3db") throw Error("Edited after freeze")
const rules = await loadRules()
const candidate = [...rules, parseRule(enforcement, text)].sort((a,b) => a.id < b.id ? -1 : 1)
const previous = [...journeys]
for (const file of ["unseen","second","third","holdout","confirmation"]) previous.push(...await cases(file))
const fresh = await cases("independent")
separate(previous, fresh)
const errors = await preflight(candidate, [...previous,...fresh], ids)
if (errors.length) throw Error(errors.join("\n"))
const ask = await recorded("evaluation/independent-scores")
const before = await exercise(rules, fresh, ask, model)
const after = await exercise(candidate, fresh, ask, model)
const peer = (r:{key:string}) => / (history-|rule-|eval-claims |eval-comparison )/.test(r.key)
if (!report(after.filter(peer),before.filter(peer))) process.exitCode=1
if (!report(after.filter(row=>!peer(row)))) process.exitCode=1
