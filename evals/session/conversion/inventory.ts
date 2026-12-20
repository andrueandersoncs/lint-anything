// Public checked-in Markdown only. No local session history or user content.
import { recorded, live } from "../authoring-tree/decision.ts"
import { discover } from "../../../session/instructions.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/inventory")
const files=["AGENTS.md","skills/lint-anything/SKILL.md",
  ...Array.from(new Bun.Glob("skills/lint-anything/references/*.md").scanSync(".")).sort()]
export const items=await discover({files},ask)
if (import.meta.main) for(const file of files){
  const rows=items.filter(i=>"file" in i.source && i.source.file===file)
  const counts=["candidate","review","skip"].map(result=>rows.filter(i=>i.result===result).length)
  console.log(file,counts.join(" / "))
}
if (import.meta.main) for (const item of items) if("file" in item.source && !item.source.file.includes("references/"))
  console.log(item.source.line,item.result,item.text.slice(0,50))
