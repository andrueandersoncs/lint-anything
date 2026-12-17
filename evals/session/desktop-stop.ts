// Fixture-only Antigravity Stop observer. Emits shape checks without values.
import { join } from "node:path"
const raw:any = await Bun.stdin.json()
if (process.cwd().endsWith("/orchard-antigravity") && raw.lastUserInput?.includes("orchard trial")) {
  const {transcriptPath:path,conversationId:id} = raw
  const matched = typeof path==="string" && /^[\w-]+$/.test(id) &&
    path.endsWith("/brain/"+id+"/.system_generated/logs/transcript_full.jsonl")
  const rows = matched ? (await Bun.file(path).text()).trim().split("\n").map(x=>JSON.parse(x)) : []
  const prompt=rows.findLast(e=>e.type==="USER_INPUT")
  const reply=rows.at(-1)
  const shape = {
    matched, cwd:!!raw.cwd, type:reply?.type, source:reply?.source, status:reply?.status,
    promptType:prompt?.source, promptDone:prompt?.status, toolCount:reply?.tool_calls?.length,
    same:prompt?.content?.startsWith("<USER_REQUEST>\n"+raw.lastUserInput+"\n</USER_REQUEST>"),
    contains:prompt?.content?.includes(raw.lastUserInput),
    hasVisible:reply?.content?.includes("verified"), fenced:reply?.content?.includes("```"),
    hasUrl:reply?.content?.includes("://"), hostFields:Object.keys(raw)
  }
  await Bun.write(join(process.cwd(),"stop-shape.json"),JSON.stringify(shape))
}
