// Paired invitation probe. Fresh and existing prompts are synthetic. Reuse
// only identical decision requests. Never publish one-use handles.
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { planRequests } from "../../../../src/decision-model.ts"
import { hash } from "../../../../session/rules.ts"
import type { Event, Rule } from "../../../../session/types.ts"
import { model, url } from "../../incremental-plan.ts"
import { families as calibration } from "../../live-discovery-calibration.ts"
import { families as confirmation } from "../../live-discovery-cases.ts"
import { families as fresh } from "../../live-discovery-fresh.ts"
import { families as final } from "../../live-discovery-final.ts"
import { families as feature } from "../../feature-holdout.ts"
import { families as actor } from "../../actor-holdout.ts"
import { corpus } from "../release/install.ts"
import { fixtures, results } from "../release/learning.json"
import { live, recorded } from "../decision.ts"
import { reporting } from "./reporting.ts"
import { related } from "./mixed-related.ts"
import { before, after, focused } from "./mixed-questions.ts"

const group = Bun.argv[3] ?? "known"
if (!["known","pairs","reporting"].includes(group)) throw Error("Unknown cohort")
if (Bun.argv[4] !== "isolated") {
  const root = await realpath(await mkdtemp(join(tmpdir(),"mixed-method-")))
  try {
    const child = Bun.spawn([process.execPath, "--no-env-file", import.meta.path, live ? "live" : "replay", group, "isolated", Bun.argv[4] ?? "conditional"], {
      cwd:root, env:{ HOME: root, GEMINI_API_KEY: live ? process.env.GEMINI_API_KEY : undefined },
      stdout:"inherit", stderr:"inherit"
    })
    process.exitCode = await child.exited
  } finally {
    await rm(root,{recursive:true,force:true})
  }
} else {
  if (homedir() !== process.cwd() || !homedir().includes("/mixed-method-")) throw Error("Missing isolation")
  await run()
}

type Usage = {requests:number, tokens:number}
type Batch = Usage & {digest:string, scores:number[]}
type Case = {
  id:string, kind:string, expected:boolean, text:string, prior?:[string,string], rules:Rule[],
  previous?:{review:boolean,batches:Batch[]}
}
function sha(s:string) { return new Bun.CryptoHasher("sha256").update(s).digest("hex") }
async function run() {
  const { learn } = await import("../../../../session/learning.ts")
  const graph = group==="reporting" ? await (await import("./install.ts")).corpus() : await corpus()
  const name = "mixed-" + (group === "known" ? "" : group+"-") + "scores"
  const ask = await recorded("progressive/" + name)
  const variant = Bun.argv[5]!
  const report = variant==="report"
  if (!report && (!["conditional","pilot","focused"].includes(variant) || group === "pairs" && variant !== "conditional") || group==="reporting" && !report)
    throw Error("Unknown comparison")
  const release = await Bun.file(import.meta.dir + "/../release/learning-scores.json").json()
  const usage = new Map<string,Usage>()
  const arms = {before:[] as string[],after:[] as string[]}
  async function measure(row:Case, arm:"before"|"after") {
    const events:Event[] = row.prior ? [{kind:"prompt",text:row.prior[0]},{kind:"stop",text:row.prior[1]}] : []
    events.push({kind:"prompt",text:row.text})
    let filtered:string|undefined
    const batches:string[] = []
    const result = await learn(events,hash(JSON.stringify([row.id,arm])),row.rules,async (evidence,input) => {
      const mixed = input[0]?.instructions.startsWith("Live method:") && input.length === 3
      if (mixed && !Bun.deepEquals(before,input)) throw Error("Unexpected follow-up")
      const changed = arm === "after" && variant === "conditional"
      const questions = mixed && arm === "after" && !changed && !report ? variant === "pilot" ? after : focused : input
      if (changed && questions[0]?.instructions.startsWith("Live novelty:")) {
        const {human,known} = JSON.parse(evidence.split("\n")[1]!)
        if (known.length > 16) {
          const retained = await related(human,known,async (evidence,questions)=>{
            batches.push(hash(JSON.stringify({model,url,evidence,questions})))
            return ask(evidence,questions)
          })
          filtered = evidence.split("\n")[0] + "\n" + JSON.stringify({human,known:retained})
        }
      }
      evidence = filtered ?? evidence
      const key = hash(JSON.stringify({model,url,evidence,questions}))
      const index = batches.push(key)-1
      const read = async ():Promise<(number|undefined)[]> => {
        if (row.previous && (!mixed || arm === "before" || changed)) {
          const {requests} = planRequests(evidence,questions,{model,format:"gemini"})
          const batch = row.previous.batches[index]
          if (!batch || batch.digest !== sha(requests.map(r => r.body).join("\0"))) throw Error("Changed request " + row.id)
          usage.set(key,batch)
          return batch.scores
        }
        const packed = hash(JSON.stringify({model,url,evidence,questions:questions.map(q=>({type:"noul",...q}))}))
        if (release[packed]) {
          usage.set(key,release[packed])
          return release[packed].scores
        }
        if (arm === "before" && group === "known") throw Error("Missing baseline " + row.id)
        return ask(evidence,questions)
      }
      const scores = await read()
      const [step,product,verify] = scores
      // Simulate the extra authorization of review only. No synthetic
      // scores enter the saved batches, the novelty screen or matching.
      if (report && arm==="after" && mixed && await reporting(evidence, scores,async(evidence,questions)=>{
        batches.push(hash(JSON.stringify({model,url,evidence,questions})))
        return ask(evidence,questions)
      }))return [1,0,1]
      if (changed && mixed && step! > .2 && step! < .8 && product! < .8 && verify! >= .8) {
        batches.push(hash(JSON.stringify({model,url,evidence,questions:after})))
        const [method,alone,assigned] = await ask(evidence,after)
        // Reuse the production threshold logic only if both affirmative
        // answers and the product veto meet the follow-up conditions.
        if (method! >= .8 && alone! < .8 && assigned! >= .8) return [method,alone,assigned]
      }
      return scores
    })
    const review = !!result?.guidance
    if (arm === "before" && row.previous &&
        (row.previous.review !== review || row.previous.batches.length !== batches.length)) throw Error("Changed baseline " + row.id)
    arms[arm].push(...batches)
    return {review,batches}
  }

  async function pair(row:Case) {
    const baseline = await measure(row,"before")
    const candidate = await measure(row,"after")
    return {id:row.id,kind:row.kind,expected:row.expected,before:baseline.review,after:candidate.review,
      changed:!Bun.deepEquals(baseline.batches,candidate.batches),batches:candidate.batches}
  }
  const rows = []
  if (group === "known") {
    for (const {id,prompt,support} of fixtures) {
      const result = await pair({id,kind:"release",expected:support>0,text:prompt,rules:graph})
      if (result.before !== results.find(r=>r.id===id)?.invited) throw Error("Changed invitation " + id)
      rows.push(result)
      console.log(result)
    }
    for (const [name,families] of [
      ["mixed-actor-known",{...calibration,...confirmation,...fresh,...final,...feature}],
      ["actor-holdout",actor]
    ] as const) {
      const data = await Bun.file(import.meta.dir + "/../../" + name + ".json").json()
      const old = new Map<string,Case["previous"]>(data.rows.map((r:{id:string,after:Case["previous"]})=>[r.id,r.after]))
      if (data.model !== model || old.size !== Object.values(families).flat().length) throw Error("Changed cohort")
      for (const [family,cases] of Object.entries(families)) {
        for (const [index,[kind,text,prior]] of cases.entries()) {
          const id = family + "-" + (index+1)
          const previous = old.get(id)
          if (!previous) throw Error("Missing case " + id)
          const expected = ["single","multiple","standing","correction"].includes(kind)
          const result = await pair({id,kind,text,prior,previous,expected,rules:[]})
          rows.push(result)
        }
      }
    }
  }
  if (group==="reporting") {
    const holdout: {id:string, report:string,product:string,waiver:string}[]=await Bun.file(import.meta.dir+"/reporting-holdout.json").json()
    for(const family of holdout)for(const kind of ["report","product","waiver"] as const){
      rows.push(await pair({id:family.id+"-"+kind,kind,expected:kind==="report",text:family[kind],rules:graph}))
    }
  }
  if (group === "pairs") {
    if (sha(await Bun.file(import.meta.dir+"/mixed-pairs.ts").text()) !==
        "d4e7a63c4ee337488e4e51a113e3980bbe47a769d764f895d339e780a3838abe") throw Error("Changed prompts")
    const {pairs} = await import("./mixed-pairs.ts")
    for (const [family,...samples] of pairs) {
      for (const [i,text] of samples.entries()) {
        const kind = ["mixed","product","restricted"][i]!
        const result = await pair({id:family+"-"+kind,kind,expected:i===0,text,rules:graph})
        rows.push(result)
        console.log(result.id,result.before,result.after,result.batches.length)
      }
    }
  }
  for (const [kind,set] of Map.groupBy(rows,row=>row.kind))
    console.log(kind, set.length, "before",set.filter(r=>r.before).length, "after",set.filter(r=>r.after).length,
      "changed input",set.filter(r=>r.changed).length,"changed outcome",set.filter(r=>r.before!==r.after).map(r=>r.id))
  console.log("Errors",rows.filter(r=>r.after!==r.expected).map(r=>r.id))
  const cache = await Bun.file(import.meta.dir+"/"+name+".json").json()
  for (const [arm,keys] of Object.entries(arms)) {
    const batches = keys.map(key=>usage.get(key) ?? cache[key])
    console.log(arm,"logical requests",batches.reduce((n,b)=>n+b.requests,0),
      "input tokens",batches.reduce((n,b)=>n+b.tokens,0))
  }
}
