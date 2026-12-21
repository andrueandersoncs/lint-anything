// Local release review only. A clean regression run and release qualification
// answer different questions. Keep both visible without changing the CLI.
import {resolve} from "node:path"

export async function releaseInventory() {
  const docs = resolve(import.meta.dir,"../../../docs")
  const design = await Bun.file(resolve(docs,"design.md")).text()
  const report = await Bun.file(resolve(docs,"release-readiness.md")).text()
  const ids = Array.from(design.matchAll(/^- \*\*(AC \d+\.\d+) /gm),m=>m[1]!).sort()
  const rows = report.split("\n").filter(s=>s.startsWith("| AC "))
  const covered = rows.flatMap(row=>row.split("|")[1]!.trim().split(", ")).sort()
  if(!ids.length || !Bun.deepEquals(ids,covered)) throw Error("Reconcile the release inventory with the design criteria")
  for(const [,link] of report.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
    if(!await Bun.file(resolve(docs,link!)).exists()) throw Error("Missing release evidence "+link)
  }
  const work = report.split("## Design cross-check")[0]!.split("\n").filter(s=>s.startsWith("| ") && !/^\| (Status |---)/.test(s))
  if(!work.length) throw Error("Missing release inventory")
  const holds=[]
  for(const line of work) {
    const [,state,title,closure] = line.split("|").map(s=>s.trim())
    if(!title || !closure || !["Hold","Open","Legacy","Closed"].includes(state!)) throw Error("Incomplete review row "+line)
    if(state==="Closed") {
      if(!closure.includes("](")) throw Error("Link the closing evidence for "+title)
      continue
    }
    if(state==="Hold") holds.push(title)
    console.log(state,"·",title.replace(/\[([^\]]+)\]\([^)]+\)/g,"$1"))
  }
  console.log(ids.length,"criteria indexed ·",holds.length,"release holds · docs/release-readiness.md")
  return holds
}
if(import.meta.main && (await releaseInventory()).length) process.exitCode=1
