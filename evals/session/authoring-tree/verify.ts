import { here, seed, provider, live } from "./decision.ts"
import type { Event, Verdict } from "../../../session/types.ts"
import { verifyTraces, type Trace } from "../../../session/learning-store.ts"
const rules = await seed()
const assess = await provider("checks")
const cases: {name:string; events:Event[]; sent:string[]; verdict?:[string,Verdict]}[] = []
const prompt = (text:string):Event => ({kind:"prompt",text})
// The recorded answers are keyed by the exact prompt from the study.
const html = live ? await Bun.file(here("../../../timeline/index.html")).text()
  : (await Bun.$`git -C ${import.meta.dir} show 45dd89b13f983bcbe2665526937a80c24f80fa19:timeline/index.html`.quiet()).text()
const dashboard = html.match(/<textarea id="history-prompt"[^>]*>([^<]+)</)![1]!
const scope = "history-scope", order = "history-order", evidence = "history-evidence"
const derive = "Learn from approved past sessions and draft a reusable rule for naming library exports."
const ordered = "Draft a rule from past conversations requiring the agent to inspect a source file before editing it."
for (const [name,text] of Object.entries({
  hi:"Hi!", typo:"Please fix a typo in the headings.", discuss:"How does learning from past sessions work?",
  count:"Only count sessions and messages in this project history.", summary:"Summarize our three previous sessions.",
  learn:"Add a model training loop to improve learning from historical data in our app.",
  review:"Arrange an independent review before reporting this fix.", quoted:'Translate “learn from past sessions” to French.',
  explain:"Why did you change the rule that checks a review happened before release?"
})) cases.push({name,events:[prompt(text)],sent:[]})
for (const text of ["Cancel that. Just say hi.","Hi!"]) cases.push({name:text,events:[prompt(ordered),prompt(text)],sent:[]})
cases.push({name:"dashboard",events:[prompt(dashboard)],sent:[evidence]},
  {name:"naming",events:[prompt(derive)],sent:[evidence,scope]},
  {name:"order",events:[prompt(ordered)],sent:[evidence,order,scope]})
for(const rule of rules.filter(r=>r.criteria)){
  const traces:Trace[] = await Bun.file(here("examples/" + rule.id + ".json")).json()
  verifyTraces(traces)
  for (const [i,t] of traces.entries()) {
    const results = await assess(rules,[...t.events])
    for (const [j,row] of results.entries()) {
      const decision = row.decisions.find(d => d.id === rule.id)!
      if (decision.verdict !== t.expect[j] || (j === 0 && row.sent.includes(rule.id) !== (t.expect[j]!=="inapplicable")) ||
        (!!row.reply.block !== (t.expect[j] === "violation"))) {
        console.log(rule.id,i,j,t.expect[j],decision.verdict,row.sent,row.reply.block,row.checks)
        process.exitCode = 1
      }
    }
  }
}
for (const test of cases) {
  const result = (await assess(rules,test.events)).at(-1)!
  const match = test.events.length>1 ? result.decisions.filter(d=>d.applicable).map(d=>d.id) : result.sent
  console.log(test.name,match.join(",")||"quiet",result.checks)
  if (test.name === "dashboard" ? !match.includes(evidence) || match.includes(order) : !Bun.deepEquals(match,test.sent)) process.exitCode=1
}
