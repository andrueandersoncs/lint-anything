// Exercise the packaged review helper from the previous project graph
// through each revision, including rejected drafts and the final joins.
import { project, pkg } from "../../../../../../hosts-project.ts"
import { recorded } from "../../../../../decision.ts"
import { get, original } from "./targets.ts"

const ask = await recorded("passages/mixed/detector/recovery/precision/verification")
let failure:unknown
const p = await project("codex", undefined, async(evidence,questions)=>{
  try {return await ask(evidence,questions.map(({instructions,criteria})=>({instructions,criteria})))}
  catch(error) {console.error(error);failure=error;return questions.map(()=>undefined)}
})
const load=(name:string)=>Bun.file(import.meta.dir+"/"+name+".json").json()
const path=(id:string)=>p.path(".lint-anything/learning/"+id+".md")
const review=async(data:object)=>JSON.parse(await p.run([process.execPath,"--no-env-file",
  pkg+"/skills/lint-anything/scripts/review-session.js"],data))
async function reject(data:object) {
  try {await review(data)} catch {
    if(failure) throw failure
    return
  }
  throw Error("Accepted invalid refinement")
}

try {
  await Bun.write(path("recovery"),original)
  const first=await review(await load("failed-draft"))
  if (!first.staged || first.version!==(await load("failed-confirm")).version) throw Error("Changed rejected draft")
  await reject(await load("failed-confirm"))
  if(await Bun.file(path("turn")).exists()) throw Error("Failed verification activated")
  for (const [proposal,check,product] of [
    ["turn-draft","turn-confirm","turn"],
    ["recovery-draft","recovery-confirm","recovery"],
    ["revise","verify","revised"],
    ["next","confirmation","final"],
    ["combine","combined-check","combined"],
    ["narrow","narrow-check","narrow"]
  ] as const) {
    const input=await load(proposal)
    const confirm=await load(check)
    const read=async()=>await Bun.file(path(input.id)).exists()?Bun.file(path(input.id)).text():undefined
    const before=await read()
    if (proposal==="next") {
      await reject(await load("failed-next"))
      await reject(await load("failed-next2"))
    }
    if (proposal==="narrow") await reject(await load("failed-narrow"))
    if (proposal==="combine") {
      for (const when of [{all:["standing"]},{any:["suppress"]},{all:[] }]) {
        await reject({...input,candidates:[[{id:"suppress",when}]]})
      }
    }
    const draft=await review(input)
    if(!draft.staged || draft.version!==confirm.version || await read()!==before) throw Error("Draft leak or version drift")
    const outcome=await review(confirm)
    if(outcome.staged || await read()!==await get(product)) throw Error("Unexpected activation")
    await reject(confirm)
    if(await read()!==await get(product)) throw Error("Stale confirmation changed the active graph")
    console.log(product,outcome.version)
  }
  if(failure) throw failure
} finally {await p.close()}
