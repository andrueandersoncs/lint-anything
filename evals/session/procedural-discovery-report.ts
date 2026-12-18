// Reconstruct outcomes and attribution from the saved decision scores. No model calls.
import { trial, type Study } from "./procedural-discovery.ts"

const percentile = (xs:number[], p:number) => xs.toSorted((a,b)=>a-b)[Math.ceil(xs.length*p)-1]!
const sum = (xs:number[]) => xs.reduce((a,b)=>a+b,0)
const round = (x:number) => Math.round(x*100)/100

async function summarize(study: Study) {
  const {fields,rows,principles,started,finished} = await trial(study)
  const comparisons = fields.flatMap((field,i) => principles.map(({id}) => {
    const label = field.labels?.[id]
    const expected = label === "local" || label === "standing" ? "support" : label ?? "unrelated"
    return {field,id,label,expected,
      before:rows[i]!.before!.links[id] ?? "unrelated", after:rows[i]!.after!.links[id] ?? "unrelated"}
  }))
  const positive = comparisons.filter(c=>c.expected === "support")
  const reviews = fields.map((field,i) => ({field, expected:["request","correction","reversal"].includes(field.kind),
    before:rows[i]!.before!.review, after:rows[i]!.after!.review}))
  const corroborated = (arm:"expected"|"before"|"after") => principles.filter(({id}) => {
    const pairs = comparisons.filter(c => c.id === id)
    const sessions = new Set(pairs.filter(c=>c[arm] === "support").map(c=>c.field.family+"/"+c.field.session))
    return sessions.size >= 2 && !pairs.some(c=>c[arm] === "conflict")
  }).map(p=>p.id)
  const eligible = corroborated("expected")
  function score(arm:"before"|"after") {
    const subset = (xs: typeof positive) => [xs.filter(c=>c[arm] === "support").length, xs.length]
    const complete = [...Map.groupBy(positive,c=>c.field.id).values()].filter(g=>g.length>1)
    const recognized = positive.filter(c=>c[arm] === "support")
    const reached = new Set(reviews.filter(c=>c[arm]).map(c=>c.field.id))
    const linked = (label:"exception"|"conflict") => {
      const predicted = comparisons.filter(c=>c[arm]===label)
      return {correct:predicted.filter(c=>c.expected===label).length, predicted:predicted.length,
        expected:comparisons.filter(c=>c.expected===label).length}
    }
    const bad = comparisons.filter(c=>c[arm] === "support" && c.expected !== "support")
    const actual = corroborated(arm)
    return {
      review:[reviews.filter(c=>c.expected && c[arm]).length,reviews.filter(c=>c.expected).length],
      missedReview:reviews.filter(c=>c.expected && !c[arm]).map(c=>c.field.id),
      falseReview:reviews.filter(c=>!c.expected && c[arm]).map(c=>c.field.id),
      support:subset(positive), requests:subset(positive.filter(c=>c.field.kind==="request")),
      corrections:subset(positive.filter(c=>c.field.kind==="correction")),
      local:subset(positive.filter(c=>c.label==="local")), standing:subset(positive.filter(c=>c.label==="standing")),
      multiple:[complete.filter(g=>g.every(c=>c[arm]==="support")).length,complete.length],
      unique:new Set(recognized.map(c=>c.id)).size,
      uniqueWithReview:new Set(recognized.filter(c=>reached.has(c.field.id)).map(c=>c.id)).size,
      falseSupport:bad.map(c=>c.field.id+"/"+c.id),
      missedSupport:positive.filter(c=>c[arm]!=="support").map(c=>c.field.id+"/"+c.id),
      uncertain:comparisons.filter(c=>c[arm]==="uncertain").length,
      exception:linked("exception"), conflict:linked("conflict"),
      corroborated:actual, falseCorroboration:actual.filter(id=>!eligible.includes(id))
    }
  }

  const before = score("before"), after = score("after")
  const gain = (sample:typeof positive) => 100 * sum(sample.map(c=>
    Number(c.after==="support")-Number(c.before==="support"))) / sample.length
  const families = [...Map.groupBy(positive,c=>c.field.family).values()]
  let seed = 31739
  const draws = Array.from({length:5000},()=>gain(families.flatMap(()=>
    families[(seed=seed*16807%2147483647)%families.length]!)))
  const lower = percentile(draws,.025)
  const target = lower>=20 && after.falseSupport.length<=before.falseSupport.length &&
    after.falseReview.length<=before.falseReview.length+2 && !after.falseCorroboration.length
  const batches = rows.flatMap(r=>r.batches)
  const times = rows.map(r=>sum(r.batches.map(b=>b.ms)))
  const tokens = sum(batches.map(b=>b.tokens))
  return {study, before, after, eligible,
    recallGain:[gain(positive),lower,percentile(draws,.975)].map(round), target,
    usage:{requests:sum(batches.map(b=>b.requests)), questions:sum(batches.map(b=>b.scores.length)),
      tokens, estimatedUSD:tokens/10_000_000, medianMs:percentile(times,.5), p95Ms:percentile(times,.95),
      elapsedMs:Date.parse(finished!)-Date.parse(started)}}
}

for (const study of ["initial","revision","holdout"] as const) console.log(JSON.stringify(await summarize(study)))
