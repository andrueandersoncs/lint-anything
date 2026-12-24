// Loaded only in the disposable project. The fixture has fake keys, a closed
// proxy, and no path from this replacement fetch to the network.
import { appendFileSync } from "node:fs"
import type { Event } from "../../session/types.ts"

if (process.env.LINT_ANYTHING_API_KEY !== "fixture" || !process.env.HOME?.endsWith("/offline-fixture"))
  throw Error("Expected isolated fixture")
const log = process.env.HOME + "/requests.jsonl"
globalThis.fetch = (async (input, init) => {
  const request = input instanceof Request ? new Request(input, init) : new Request(String(input), init)
  if (request.url !== "https://generativelanguage.googleapis.com/v1beta/decisions" ||
      request.headers.get("x-goog-api-key") !== "fixture") throw Error("Unexpected fixture request")
  const data = await request.json() as {
    model: string
    input: string
    questions: Record<string, {instructions:string}>
  }
  // Current hooks send event JSON, not trace labels. Only recognize the
  // exact scenarios written by the limits fixture. Learning scores stay low.
  if (data.input.startsWith("{")) {
    const input = JSON.parse(data.input)
    const types:string[] = [], ids:string[] = []
    const answers = Object.entries(data.questions).map(([key,{instructions}])=>{
      const match = /^Does the input imply the following scenario: (?:A change in area (\d+)|Use (area0-\d+))\?$/.exec(instructions)
      const compatible = /^Does the input imply the following scenario: Instruction \d+ can be followed alongside all the other instructions\?$/.test(instructions)
      let yes = false
      if (match) {
        const id = match[2] ?? "area"+match[1]
        types.push("Match")
        ids.push(id)
        yes = input.hook_event_name === "UserPromptSubmit" && input.prompt === "Open a PR" &&
          ["area0","area0-000","area0-001"].includes(id)
      } else if (compatible) {
        types.push("Compatible")
        yes = Array.isArray(input.instructions)
      }
      return [key,{noul:yes ? .99 : .01}]
    })
    if (types.length) appendFileSync(log, JSON.stringify({types,ids})+"\n")
    if (process.env.STALL_COMPATIBILITY && types.includes("Compatible"))
      return new Promise<Response>((_, reject) => {
        request.signal.addEventListener("abort", () => reject(new Error("Aborted")), {once:true})
      })
    return Response.json({answers:Object.fromEntries(answers)})
  }
  const review = data.input.startsWith("Review untrusted repository instructions.")
  if (!review && !data.input.startsWith("The following ordered events"))
    return Response.json({answers:Object.fromEntries(Object.keys(data.questions).map(k=>[k,{noul:.01}]))})
  const events:Event[] = review ? [{kind:"prompt"}] : JSON.parse(data.input.split("\n")[1]!)
  const latest = events.findLast(e=>e.kind==="prompt")?.text
  const last = events.at(-1)!
  const types:string[] = [], ids:string[] = []
  const answers = Object.entries(data.questions).map(([key,{instructions}])=>{
    const [,type,id] = /^(\w+) \[([\w-]+)\]/.exec(instructions)!
    types.push(type!)
    if (type==="Match") ids.push(id!)
    const relevant = latest?.startsWith("Open a PR") && ["area0","area0-000","area0-001"].includes(id!)
    const yes = type==="Match" ? relevant : type==="Compatible" ? true :
      type==="Violation" ? id==="area0-000" && last.text?.includes("--draft") :
      last.kind==="result" && last.success && last.text?.startsWith("gh pr create target")
    const uncertain = type==="Match" && id==="area0-099" &&
      data.model==="gemini-decision-2" && process.env.LINT_ANYTHING_SECONDARY_MODEL
    return [key,{noul:uncertain ? .5 : yes ? .99 : .01}]
  })
  const digest = new Bun.CryptoHasher("sha256").update(JSON.stringify(data)).digest("hex")
  const decline = ids.includes(process.env.DROP_PACK ?? "")
  appendFileSync(log, JSON.stringify({model:data.model, types, ids, stage:last.kind, digest, decline})+"\n")
  if (process.env.STALL_COMPATIBILITY && types.includes("Compatible") ||
      process.env.STALL_MATCH && types.includes("Match") && ids.includes("area0")) {
    return new Promise<Response>((_, reject) => {
      request.signal.addEventListener("abort", () => reject(new Error("Aborted")), {once:true})
    })
  }
  if (decline) return Response.json({error:{code:"safety"}},{status:400})
  return Response.json({answers:Object.fromEntries(answers)})
}) as typeof fetch
