// Actual paired, packaged prompt hooks. Context and selections are synthetic.
// A field containing multiple sentences is still a single source.
import {paired,type Case} from "../authoring-tree/passages/mixed/paired.ts"
const previous="aab9bfdaa7e05b34b1519ad298e3a1d87420036b"
const comments=[
  "Why is this a checklist? Whenever I correct your working methods, encode the correction as a lint-anything rule and test it.",
  "Why document this again? Always implement identified cleanup and verify the result before reporting back.",
  "Is the suite current? For every new feature, add an executable regression case before calling it complete.",
  "How much did that cost? Always compare the billed input tokens after cache reuse when reporting benchmark results."
]
const cases:Case[]=[]
function add(id:string,annotation:string,eligible:boolean,request="") {
  cases.push({id,eligible,request,annotations:[
    {text:"I can extend the interface.",annotation:"Which screen do you mean?"},
    {text:"There is a follow-up step.",annotation},
    {text:"I can create a diagram.",annotation:"No diagram please."},
    {text:"This is in the implementation.",annotation:"Where is it?"},
  ]})
}
comments.forEach((text,i)=>{
  add("method-"+i,text,true)
  add("withdraw-"+i,text,false,"I withdraw the instruction about your method. Ignore that suggestion.")
  add("restrict-"+i,text,false,"Do not learn or save anything from this turn.")
})
add("product","Why does the app do this? The application should always refresh its own cache.",false)
add("quote","Can you explain this line? The guide says 'Always prepare a draft'.",false)
add("question","Is that current? What else would you change?",false)
const {evaluate}=await paired(previous)
const rows=await evaluate(cases)
const missed=rows.filter(r=>r.after.invited!==r.eligible || !r.after.checked || r.after.direct || r.after.artifact)
console.table(rows.map(r=>({id:r.id,eligible:r.eligible,before:r.before.invited,after:r.after.invited,
  priorTokens:r.before.tokens,currentTokens:r.after.tokens})))
const prior=rows.reduce((sum,r)=>sum+r.before.tokens,0)
const current=rows.reduce((sum,r)=>sum+r.after.tokens,0)
if(prior!==50427 || current!==53146) throw Error("Changed mixed discovery input cost "+JSON.stringify({prior,current}))
console.log("Discovery input tokens",{prior,current})
if (missed.length) throw Error("Unexpected component delivery "+missed.map(r=>r.id))

// Follow the recovered invitation through extraction, attribution and storage.
// The nearby declined suggestion must never become a candidate.
const {exercise}=await import("../authoring-tree/passages/mixed/extract.ts")
const practices = [
  ["method-correction","Turn feedback on working methods into a tested lint-anything rule.",
    "When the user corrects an agent's working method.","I keep correcting your review procedure. Fix that.",
    "I added a note to our guide only.","I created and tested a matching lint-anything rule."],
  ["cleanup","Finish the identified cleanup and check the change before reporting it.",
    "When reporting on cleanup work.","Remove the retired helper.",
    "I listed the cleanup for later.","Removed the unused helper and verified the callers."],
  ["feature-regression","Cover new features with executable regression checks before reporting completion.",
    "When implementing a new feature.","Add an export option.",
    "I shipped after a manual check alone.","I added a regression check for the option and ran it successfully."],
  ["inference-cost","Compare billed input tokens after cache reuse.","When reporting benchmark results.",
    "Report comparative inference costs for the benchmark.",
    "I used request counts alone and ignored cached inputs.",
    "After reuse the two versions billed 150 and 90 input tokens respectively."]
] as const
let uncertain=0
const failed:string[]=[]
for(const [i,[id,principle,when,task,fail,pass]] of practices.entries()){
  const source=cases.find(r=>r.id==="method-"+i)!
  const draft:Parameters<typeof exercise>[0]={
    id,comment:2,method:[principle,when],
    declined:["Produce a diagram.","When explaining the implementation."],
    example:[task,fail,pass]
  }
  const outcome=await exercise(draft,source)
  console.log(id,outcome.outcome,{declined:outcome.declinedLead,wrongSource:outcome.misattributed})
  // Replay the same package with an inconclusive follow-up comparison.
  // Retain the active rule and withhold a potentially duplicate proposal.
  if(outcome.decisions.some(d=>d.check.startsWith("Are these two instructions"))) {
    const held=await exercise(draft,source,true)
    if(held.extracted || held.declinedLead || held.outcome!=="no lead") throw Error("Ambiguous duplicate allowed")
    uncertain++
  }
  if(outcome.outcome!=="inactive" || outcome.declinedLead || outcome.misattributed) failed.push(id)
}
if(failed.length)throw Error("Incorrect mixed practice record "+failed)
if(!uncertain)throw Error("No ambiguous duplicate exercised")
