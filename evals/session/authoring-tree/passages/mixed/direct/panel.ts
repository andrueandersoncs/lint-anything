// Generate once, unseen by the detector. The model only receives synthetic
// task specifications and has no tools, project context or session history.
import { author } from "../../../full/author.ts"
const confirmation = Bun.argv[3]==="confirmation"
const recovery = Bun.argv[3]==="recovery"
const recheck = Bun.argv[3]==="recheck"
const narrow = Bun.argv[3]==="narrow"
const precision = narrow || Bun.argv[3]==="precision"
const domains = narrow ? [
  "documentary film editing","geography curricula","community radio programming","sailing regattas",
  "archaeological field reports","industrial design portfolios","road closure maps","electricity consumption dashboards",
  "music composition software","food festival logistics","calligraphy workshops","rail freight accounting"
] : precision ? [
  "fabrication workshops","hiking trip planning","digital cataloging","horticulture journals",
  "language teaching","factory automation software","charity events","public records",
  "mapping applications","meteorological observations","stage lighting","bicycle repair shops"
] : recheck ? [
  "museum conservation","amateur astronomy","orchestral auditions","supply chain dashboards",
  "school newspapers","wildlife photography","culinary training","factory maintenance",
  "urban planning","retail store layouts","translation tools","railway simulation games"
] : recovery ? [
  "photography archives","community gardens","Game development tools","children's book design",
  "podcast production","geological mapping","kitchen planning","school sports tournaments",
  "spreadsheets and financial reporting","transit apps","network reliability reporting","textile conservation"
] : confirmation ? [
  "compiler and parser tools", "theatre productions", "rail infrastructure planning",
  "technical support and troubleshooting", "textbook editing", "public libraries",
  "desktop application releases", "orchestral rehearsal planning", "data visualization",
  "inventory and warehouse scheduling", "open source documentation", "horticulture and botany"
] : [
  "mobile and device software", "audio and video editing", "database and storage changes",
  "community events and print materials", "developer tools", "archival and museum research",
  "web UI work", "outdoor sports and coaching", "scientific data software",
  "travel and logistics", "messaging and calendar apps", "creative studio work"
]
const negatives = ["unaccepted proposal with a factual question", "product or deliverable behavior only",
  "approval withdrawn by the request", "one-time exception only", "read-only request", "explicit ban on learning",
  "procedure assigned to someone other than the assistant", "vague praise or vague quality goal", "instruction only quoted for discussion"]
const system = 'Generate synthetic examples in English. Return only JSON arrays, no markdown. Never include real personal data or secrets.'
const dir = import.meta.dir+(narrow ? "/../detector/recovery/precision/validation/" : precision ? "/../detector/recovery/precision/" : recheck ? "/../detector/recovery/recheck/" : recovery ? "/../detector/recovery/" : confirmation ? "/confirmation/" : "/")
async function batch(index:number) {
  const path = dir+"panel-"+index+".json"
  if (await Bun.file(path).exists()) return
  const kinds = ["request","comment","endorsement","comment","endorsement","request",
    ...Array.from({length:6},(_,j)=>negatives[(index*6+j)%negatives.length]!)]
  const prompt = 'Write 12 realistic, distinct tasks in '+domains[index]+
    '. Each is a user reply to an assistant containing two annotations on prior assistant sentences, and a separate request. '+
    'Return a JSON array of exactly 12 arrays of 5 nonempty strings in order [first prior assistant sentence, human comment on first, second prior assistant sentence, human comment on second, human request]. Each row under 370 characters. Vary language, length, position, formality and subject. Include an unrelated declined suggestion in each. Avoid boilerplate. '+
    'Positive rows ask the assistant to use ONE concrete reusable method of doing, checking or reporting work alongside an ordinary task, without asking for rules or learning. For request put the method in the request alone, for comment in a human comment alone, and for endorsement use a short clear assent to a proposed method described only in its paired assistant selection. '+
    'The last six rows are negatives: no surviving reusable assistant method or file convention to learn. Make them plausible near misses, including a specific method where applicable. Use this ordered row specification: '+JSON.stringify(kinds)
  const result = await author(system,prompt)
  if(result.failure) throw Error(index+" "+result.failure)
  const data = JSON.parse(result.draft.replace(/^\x60{3}json\s*|\s*\x60{3}$/g,""))
  if(data.length!==12 || data.some((row:string[])=>!Array.isArray(row)||row.length!==5||row.some(x=>typeof x!=="string"||!x.trim())))
    throw Error("Invalid batch "+index)
  const rows = data.map(([text,annotation,t,a,request]:string[],i:number)=>({
    id:(narrow?"validation-":precision?"precision-":recheck?"recheck-":recovery?"recovery-":confirmation?"confirm-":"hold-")+index+"-"+i,category:kinds[i],eligible:i<6,request,annotations:[{text,annotation},{text:t,annotation:a}]
  }))
  await Bun.write(path,JSON.stringify(rows,null,2)+"\n")
  console.log(index,result.model,result.cost)
}
if(Bun.argv[2]!=="generate") throw Error("Paid panel generation requires generate")
for(let i=0;i<domains.length;i+=3) await Promise.allSettled(domains.slice(i,i+3).map((_,j)=>batch(i+j).catch(e=>console.error(i+j,String(e).slice(0,44)))))
