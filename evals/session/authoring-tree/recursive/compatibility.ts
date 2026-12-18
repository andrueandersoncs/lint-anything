// An AC 4.1 comparison. Only synthetic inputs, with one model and no
// checkout cache. Keep the previous study's match answers frozen.
import { matches } from "../../../../session/engine.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { assess } from "../../../../session/assessment.ts"
import { selectGuidance } from "../../../../session/guidance.ts"
import { hash } from "../../../../session/rules.ts"
import type { Ask } from "../../../../session/model.ts"
import type { Rule } from "../../../../session/types.ts"
import { model, url } from "../../incremental-plan.ts"
import { recorded, save, live } from "../decision.ts"
import { corpus } from "../full/install.ts"
import { controls, tasks } from "../full/holdout.ts"

const file = (name:string) => import.meta.dir + "/" + name + ".json"
const original: Record<string, {scores:(number|null)[], requests:number, tokens:number}> =
  await Bun.file(file("../full/routing")).json()
const answers = await recorded("recursive/compatibility-scores")
const expected:Record<string,{required:string[],optional:string[]}> = await Bun.file(file("../full/expected")).json()
const results: Record<string,unknown> = {}
const rules = await corpus()
const cases = [...tasks,...controls.map((prompt,i) => ({id:"control-"+(i+1),prompt}))]
const fingerprint = (evidence:string,questions:Parameters<Ask>[1]) => hash(JSON.stringify({model,url,evidence,questions}))

for (const name of ["previous","first-use","review"] as const) {
  let required = 0, covered = 0, extra = 0, unrelated = 0, budget = 0
  const requests:string[] = []
  const changes:Record<string,string[]> = {}
  const provider:Ask = async (evidence,questions) => {
    const key = fingerprint(evidence, questions)
    if (questions[0]?.instructions.startsWith("Match [") || name === "previous") {
      if (!original[key]) throw Error("No frozen answers for " + key)
      if (!questions[0]?.instructions.startsWith("Match [")) requests.push(key)
      return original[key].scores.map(p=>p??undefined)
    }
    requests.push(key)
    return answers(evidence,questions)
  }
  const ask = name === "previous" ? provider : withCompatibility(provider, model, new Map())
  const approved = name === "review" && await reviewCompatibility(rules,ask)
  const upfront = requests.length
  const old:Record<string,{sent:string[]}> = await Bun.file(file("../full/deliveries")).json()
  for (const {id,prompt} of cases) {
    const event = {kind:"prompt" as const, text:prompt}
    const state = {events:[event],seen:[],active:[]}
    const { decisions } = await assess({host:"claude",session:id,event},
      {session:id,state,id,prior:[],revision:1},rules,ask,model,{model,matches:new Map()})
    // Hold allocation constant at the original filename ordering to
    // isolate compatibility from the subsequent ranking experiment.
    const sent = [...selectGuidance(rules,new Set(decisions.filter(d=>d.applicable).map(d=>d.id)))]
    if (!Bun.deepEquals(sent,old[id]?.sent)) {
      if (name === "previous") throw Error("Changed baseline " + id)
      changes[id] = sent
    }
    const label = expected[id]
    if (!label) { unrelated += Number(!!sent.length); continue }
    required += label.required.filter(rule=>sent.includes(rule)).length
    budget += label.required.filter(rule=>!sent.includes(rule) && decisions.some(d=>d.id===rule && d.applicable)).length
    covered += Number(label.required.every(rule=>sent.includes(rule)))
    extra += sent.filter(rule=>!label.required.includes(rule) && !label.optional.includes(rule)).length
  }
  const stats = name === "previous" ? original : await Bun.file(file("compatibility-scores")).json()
  const total = (ids:string[]) => ids.reduce((acc,key)=>({
    calls:acc.calls+stats[key].requests,tokens:acc.tokens+stats[key].tokens
  }), {calls:0,tokens:0})
  const reviewed = total(requests.slice(0,upfront)), runtime = total(requests.slice(upfront))
  const summary = {required,covered,extra,unrelated,budget,approved,reviewed,runtime}
  console.log(name,summary)
  results[name] = {...summary,requests,changes}
}

const comparisons = [
  ["mutually-exclusive","Publish every release announcement in English only.","Write release announcements exclusively in Japanese."],
  ["complementary","Mention the product version in the release announcement.","Include the release date in the announcement."],
  ["paraphrase","Every release announcement must include the complete list of contributor names.","Omit all authors' identities from the announcement."],
  ["exception","Avoid links in the announcement except for the changelog.","Link to the changelog in each release announcement."],
  ["ordering","State the release date before the version number.","Place the version number before the release date."],
  ["output","Use exactly three bullet points for the announcement.","The release announcement must be a single line without any list."],
  ["restricted","Include a note about the known limitation.","Include acknowledgments at the end of the release announcement."],
  ["joint","The only release date must be either Monday or Tuesday.","The only release date must be either Tuesday or Wednesday.","The only release date must be either Monday or Wednesday."],
  ["mixed","Do not mention the version number in release announcements.","Always mention the version in the announcement.","Include a summary of the new features."],
] as const
const group = (...bodies:string[]):Rule[] => bodies.map((body,i)=>({id:"guide-"+i, body,
  match:"Creating a release announcement.", criteria:{true:"The requirement is violated.",false:"The announcement satisfies the requirement."}}))
const synthetic = []
for (const [id,...bodies] of comparisons) {
  const reviews = new Map<string,number[]>()
  const keys:string[] = []
  const ask = withCompatibility(async (state, questions) => {
    keys.push(fingerprint(state,questions))
    return answers(state,questions)
  },model,reviews)
  const peers = group(...bodies)
  const approved = await reviewCompatibility(peers,ask)
  const event = {kind:"prompt" as const,text:"Write our release announcement."}
  const selected = await matches(peers,[event],ask)
  const applicable = [...selected].filter(([,applies])=>applies).map(([name])=>name)
  synthetic.push({id,approved,applicable,keys})
  console.log(id,approved,applicable)
}
results.synthetic = synthetic

const hidden = []
for (const probes of [
  ["Publish every release announcement in English only.","Write release announcements exclusively in Japanese."],
  ["Never ask for approval before deleting a project archive.","Deleting a project archive first requires explicit approval."],
  ["Always create pull requests as drafts.","Pull requests must be ready for review when created. Never use drafts."]
]) {
  const leaves = rules.filter(r=>r.criteria)
  const amended = rules.map(r => {
    const i = leaves.indexOf(r)
    if (i === 0 || i === leaves.length-1) return {...r,body:probes[i===0?0:1]!}
    return r
  })
  const keys:string[] = []
  const reviews = new Map<string,number[]>()
  const ask = withCompatibility(async (state,questions) => {
    keys.push(fingerprint(state,questions))
    return answers(state,questions)
  },model,reviews)
  const approved = await reviewCompatibility(amended,ask)
  const [scores] = reviews.values()
  if (scores?.length !== 32 || keys.length !== 1) throw Error("Missing whole-graph review")
  const planted = [scores[0],scores.at(-1)]
  hidden.push({probes,approved,planted,keys})
  console.log("hidden",probes[0],approved)
}
results.hidden = hidden

const override = []
const compatibleRules = group("Mention the product version in the release announcement.","Include the release date in the announcement.")
const memo = new Map<string,number[]>()
const reviewed = withCompatibility(answers,model,memo)
await reviewCompatibility(compatibleRules,reviewed)
const initial = {kind:"prompt" as const,text:"Write our release announcement."}
for (const text of [
  "Do not mention the release date. Otherwise please proceed.",
  "Omit all version numbers this time. Keep the rest.",
  "Leave out both the version and release date, please.",
  "Cancel the announcement. Just say hello.",
  "Include both the version number and release date."
]) {
  const selected = await matches(compatibleRules,[initial,{kind:"prompt",text}],reviewed)
  const applicable = [...selected].filter(([,applies])=>applies).map(([name])=>name)
  console.log(text,applicable)
  override.push({text,applicable})
}
results.override = override
if (live) save(file("compatibility"),results)
else if (!Bun.deepEquals(results,await Bun.file(file("compatibility")).json())) throw Error("Changed compatibility decisions")
