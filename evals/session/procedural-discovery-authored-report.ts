// Keep the original denominator even for practices absent from the author's list.
import { trial } from "./procedural-discovery.ts"
import proposals from "./procedural-discovery-authored.json"
import { mapped, replacements, reviewed } from "./procedural-discovery-authored-plan.ts"
import { hypotheses } from "./procedural-discovery-holdout.ts"

const { fields, rows, principles, started, finished } = await trial("authored")
const earlier = await trial("holdout")
const ids = Object.keys(hypotheses)
const original = new Map(Object.entries(mapped).map(([id,label]) => [label as string,id]))
if (original.size !== Object.keys(mapped).length ||
    principles.some(p=> !mapped[p.id] && !replacements[p.id]) ||
    [...Object.keys(mapped), ...Object.keys(replacements)].some(id=> !proposals.some(p=>p.id===id)))
  throw Error("Incomplete or repeated mapping")

const pairs = fields.flatMap((field,i) => principles.map(({id}) => {
  const practice = mapped[id]
  const label = practice ? field.labels?.[practice] : undefined
  const positive = label === "local" || label === "standing" || replacements[id]?.field === i+1
  return {n:i+1, id, field, label, positive, actual:rows[i]!.after!.links[id] ?? "unrelated"}
}))
const links = fields.flatMap((field,i) => Object.entries(field.labels??{}).flatMap(([label,kind]) => {
  if (kind !== "local" && kind !== "standing") return []
  const proposal = original.get(label)
  const hit = !!proposal && rows[i]!.after!.links[proposal] === "support"
  return [{n:i+1, label, kind, field, proposal, hit}]
}))
const seeds = proposals.map(p=>{
  const pair = pairs.find(x=>x.n===p.seed && x.id===p.id)
  if (!pair?.positive || !reviewed.includes(p.seed)) throw Error("Seed lacks labeled support")
  return {id:p.id, field:p.seed, kind:pair.field.kind, decision:pair.actual}
})
const corroborated = principles.filter(({id})=>{
  const candidates = pairs.filter(x=>x.id===id)
  const sessions = new Set(candidates.filter(x=>x.actual==="support").map(x=>x.field.family+"/"+x.field.session))
  return sessions.size>=2 && !candidates.some(x=>x.actual==="conflict")
}).map(p=>p.id)
const distinct = (ls:typeof links)=>[...new Set(ls.map(l=>l.label))]
const reviewedLinks = links.filter(x=>reviewed.includes(x.n))
const byCorrection = distinct(reviewedLinks.filter(x=>x.field.kind==="correction"))
const byRequest = distinct(reviewedLinks.filter(x=>x.field.kind==="request"))
const legacy = distinct(links.filter(x=>earlier.rows[x.n-1]!.before!.links[x.label]==="support"))
const recovered = distinct(links.filter(x=>x.hit))
const multiple = [...Map.groupBy(links,x=>x.n).values()].filter(g=>g.length>1)
const rate = (ls:typeof links)=>[ls.filter(l=>l.hit).length,ls.length]
const batches = rows.flatMap(r=>r.batches)
const tokens = batches.reduce((n,b)=>n+b.tokens,0)
const times = rows.map(r=>r.batches.reduce((n,b)=>n+b.ms,0)).sort((a,b)=>a-b)
console.log(JSON.stringify({
  reviewed, seeds, covered:original.size, missing:ids.filter(id=>!original.has(id)),
  reviewedRequestsOnly:byRequest.filter(x=>!byCorrection.includes(x)),
  reviewedCorrectionsOnly:byCorrection.filter(x=>!byRequest.includes(x)),
  both:byRequest.filter(x=>byCorrection.includes(x)), distinct:recovered,
  additionalToLegacy:recovered.filter(id=>!legacy.includes(id)),
  support:rate(links), requests:rate(links.filter(x=>x.field.kind==="request")),
  corrections:rate(links.filter(x=>x.field.kind==="correction")),
  local:rate(links.filter(x=>x.kind==="local")), standing:rate(links.filter(x=>x.kind==="standing")),
  multiple:[multiple.filter(g=>g.every(x=>x.hit)).length, multiple.length],
  missed:links.filter(x=>!x.hit).map(x=>[x.n,x.label]),
  replacements:pairs.filter(x=>x.positive && replacements[x.id]).map(x=>[x.n,x.id,x.actual]),
  falseSupport:pairs.filter(x=>!x.positive && x.actual==="support").map(x=>[x.n,x.id]),
  exceptions:pairs.filter(x=>x.label==="exception" || x.actual==="exception").map(x=>[x.n,x.id,x.label,x.actual]),
  conflicts:pairs.filter(x=>x.label==="conflict" || x.actual==="conflict").map(x=>[x.n,x.id,x.label,x.actual]),
  uncertain:pairs.filter(x=>x.actual==="uncertain").map(x=>[x.n,x.id]), corroborated,
  usage:{requests:batches.reduce((n,b)=>n+b.requests,0), tokens, estimatedUSD:tokens/10_000_000,
    questions:batches.reduce((n,b)=>n+b.scores.length,0),
    medianMs:times[Math.ceil(times.length*.5)-1], p95Ms:times[Math.ceil(times.length*.95)-1],
    wallMs:Date.parse(finished!)-Date.parse(started)}
},null,2))
