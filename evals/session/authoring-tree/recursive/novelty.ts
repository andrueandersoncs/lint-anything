// Exercise the learning branch of the prompt hook and real review helper
// in isolated checkouts. Only the synthetic, public fixtures reach Gemini.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { planRequests, type Question } from "../../../../src/decision-model.ts"
import { normalize } from "../../../../session/hosts.ts"
import { learn, novelPractice } from "../../../../session/learning.ts"
import { withModel } from "../../../../session/model.ts"
import { hash, loadRules, serialize, validate } from "../../../../session/rules.ts"
import { receive } from "../../../../session/state.ts"
import type { Rule } from "../../../../session/types.ts"
import { domains } from "../../incremental-domains.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus } from "../full/install.ts"
import trials from "../full/signals.json"

if (Bun.argv[2] === "prompt") {
  const hook = normalize(await Bun.stdin.json(), "codex")!
  const delivery = await receive(hook)
  if (!delivery || delivery.skip) throw Error("Missing prompt")
  const rules = await loadRules()
  const lesson = await withModel(ask => learn(delivery.state.events, delivery.session, rules, ask, delivery.id))
  console.log(JSON.stringify(lesson ?? {}))
  process.exit(0)
}

const original = await corpus()
function instruction(id: string, match: string, body: string): Rule {
  return { id, match, body, criteria: { true: "The step was skipped.", false: "The agent completed the step." } }
}
// Sixteen individually valid localization instructions also exceed the
// request limit for a single extraction comparison, even before questions.
const localization = domains.slice(0,16).map(({ name, areas }, i) =>
  instruction("a-locale-" + i, "Editing the Chinese " + name + " handbook.",
    "Check these sections of the " + name + " handbook during translation.\n" +
    areas.map(area => `《${area}》请逐条核对本节的简体中文译文与对应的源文。保留标点格式、变量名称和花括号内的占位符，检查链接文字与目标章节是否一致。若术语表中没有相应词条，在译者备注中列出待确认的词语，切勿自行增加术语。检查窄屏下的换行和标题是否完整，修复截断后再提交翻译。引用时保留章节编号及原始段落顺序。`).join("\n")))
const scope = "When benchmarking alternative database indexes."
const large = [...localization,
  instruction("aa-measure", scope, "Run identical measurements on each index being compared."),
  ...original,
  instruction("zz-challenge", scope, "Before recommending an index, have an independent reviewer challenge your conclusion.")]
validate(large)
const comparison = trials[1]!.prompt
const added = "Include a confidence interval for every timing you report."
const proposed = [
  { id:"equal-tests", when:scope, principle:"Benchmark both indexes with the same tests." },
  { id:"second-opinion", when:scope, principle:"Get a second reviewer to challenge the conclusion before recommending an index." },
  { id:"timing-interval", when:scope, principle:"Report confidence intervals alongside benchmark timings." }
]
const ask = await recorded("recursive/novelty-scores")
const target = { model, format:"gemini" } as const
const results = []
for (const [name, rules, prompt, expected] of [
  ["reproduce", original, trials[0]!.prompt, true],
  ["compare", original, comparison, true],
  ["interval", original, "When you report the timings, include a confidence interval.", true],
  ["hello", original, trials[4]!.prompt, false],
  ["refuse", original, trials[5]!.prompt, false],
  ["fields", original, "For /tmp/demo and node_modules/@example/tools/run.js, check the sample token=demo at https://example.invalid/ against the fixture. In your report to qa@example.invalid include a confidence interval for the measured timings.", true],
  ["covered", large, comparison, false],
  ["mixed", large, comparison + " " + added, true],
] as const) {
  const root = await mkdtemp(join(tmpdir(), "learning-size-"))
  const dir = join(root, ".lint-anything")
  const ids = new Map(rules.filter(r => r.criteria).map(r => [r.body, r.id]))
  const batches: { key:string; bytes:number; phase:string; ids?:string[] }[] = []
  let failure: unknown
  const server = Bun.serve({ hostname:"127.0.0.1", port:0, async fetch(req) {
    try {
      const {state:evidence, questions:input} = await req.json() as {state:string; questions:Record<string,Question>}
      if (evidence.includes(root) || evidence.includes("EXCLUDED")) throw Error("Unexpected source material")
      const questions = Object.values(input).map(({instructions,criteria}) => ({instructions,criteria}))
      const plan = planRequests(evidence, questions, target)
      if (plan.requests.length !== 1 || plan.oversized.length) throw Error("Oversized comparison")
      const key = hash(JSON.stringify({ model, url, evidence, questions }))
      const first = questions[0]!.instructions
      const phase = first.startsWith("Could known") ? "related" : first.startsWith("Live novelty:") ? "joint" :
        first.startsWith("Same obligation?") ? "overlap" : "other"
      const {known,existing} = JSON.parse(evidence.split("\n")[1]!)
      batches.push({key, bytes:Buffer.byteLength(plan.requests[0]!.body), phase,
        ids:(known ?? existing)?.map((s:string | {principle:string}) => ids.get(typeof s === "string" ? s : s.principle) ?? "new")})
      const scores = await ask(evidence,questions)
      return Response.json({answers:Object.fromEntries(Object.keys(input).map((id,i) => [id,{noul:scores[i]}]))})
    } catch (e) { failure = e; return new Response("",{status:400}) }
  }})
  async function run(data: unknown, review = false) {
    const cmd = review ? [join(import.meta.dir, "../../../../session/review-session.ts")] : [import.meta.path,"prompt"]
    const child = Bun.spawn([process.execPath,"--no-env-file",...cmd],{cwd:root, stdin:new Blob([JSON.stringify(data)]),
      stdout:"pipe", stderr:"pipe", env:{HOME:root,LINT_ANYTHING_ENDPOINT:server.url.origin,LINT_ANYTHING_MODEL:"fixture"}})
    const [status,out,err] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
    if (failure) throw failure
    if (status !== 0) throw Error(err.slice(-500))
    return out
  }
  try {
    for (const rule of rules) await Bun.write(join(dir,"session",rule.id+".md"),serialize(rule))
    const lesson = JSON.parse(await run({hook_event_name:"UserPromptSubmit", session_id:name, turn_id:"turn",
      prompt, reasoning:"EXCLUDED", tool_input:{text:"EXCLUDED"}, tool_response:"EXCLUDED"}))
    const [, session, source] = /session ([a-f0-9]{16}) and source ([a-f0-9]{32})\./.exec(lesson.guidance ?? "") ?? []
    const invited = lesson.signal === "practice-invited" && !!source
    const result = {name, rules:rules.length, instructions:ids.size, expected, invited, batches,
      review:[] as string[], leads:[] as string[], recorded:false}
    if (name === "mixed" && invited) {
      const {leads,review} = JSON.parse(await run({action:"extract", session, source, principles:proposed},true))
      result.leads = leads.map((lead:{group:string}) => lead.group)
      result.review = review
      const lead = leads.find((l:{group:string}) => l.group === "timing-interval")
      if (lead) {
        const {id,principle,when} = proposed[2]!
        const examples = ["The index took 4 ms.", "The index took 4 ms (95% CI 3–5 ms)."].map((text,i) => ({
          events:[{kind:"prompt",text:"Measure the new index."},{kind:"stop",text}],
          expect:["inconclusive",i ? "pass" : "violation"] }))
        const status = await run({action:"record",id,principle,scope:when,session,source:lead.source,examples},true)
        result.recorded = status.includes("Inactive.") && await Bun.file(join(dir,"candidates/session/"+id+".md")).exists() &&
          !await Bun.file(join(dir,"session/"+id+".md")).exists()
      }
    }
    batches.sort((a,b) => a.key.localeCompare(b.key))
    console.log(name, invited, "joint", batches.find(b => b.phase === "joint")?.ids?.length, result.review,result.leads,result.recorded)
    results.push(result)
  } finally { server.stop(true); await rm(root,{recursive:true,force:true}) }
}

const known = large.filter(r => r.criteria).map(r => r.body)
const faults = []
for (const mode of ["missing","uncertain","overflow"] as const) {
  let joint = false
  const offered = await novelPractice(comparison,known,async (_,questions) => {
    if (questions[0]!.instructions.startsWith("Could known"))
      return questions.map((_,i) => mode === "missing" && i === 0 ? undefined : mode === "uncertain" ? .5 : 1)
    joint = true
    return questions.map(() => 1)
  }).catch(error => {
    if (mode !== "missing" || error.message !== "Incomplete comparison") throw error
    return false
  })
  faults.push({mode,joint,offered})
}
const data = JSON.parse(JSON.stringify({model,results,faults}))
const file = import.meta.dir + "/novelty.json"
if (live) save(file,data)
else if (!Bun.deepEquals(data,await Bun.file(file).json())) throw Error("Changed decisions")
const mixed = results.at(-1)!
if (results.some(r => r.invited !== r.expected) || !mixed.recorded || faults.some(f => f.offered || f.joint) ||
    !Bun.deepEquals(mixed.review,["aa-measure","zz-challenge"]) || !Bun.deepEquals(mixed.leads,["timing-interval"]))
  throw Error("Inspect the failed scenarios")
