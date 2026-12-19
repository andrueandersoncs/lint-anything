import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Schema } from "effect"
import { Refine, refine, Confirm, confirm } from "../../../../../../../session/refinements.ts"
import { recorded, live } from "../../../../decision.ts"
import { file } from "../../paired.ts"
const input = (name:string)=>Bun.file(file("detector/recovery/"+name))
const proposal = Schema.decodeUnknownSync(Refine)(await input("draft").json(),{onExcessProperty:"error"})
const ask = await recorded("passages/mixed/detector/recovery/verification")
const root = await mkdtemp(join(tmpdir(),"review-recovery-"))
const cwd = process.cwd()
try {
  process.chdir(root)
  const draft = await refine(proposal, ask)
  console.log("Selected",draft)
  if (await input("confirm").exists()) {
    const activation = Schema.decodeUnknownSync(Confirm)(await input("confirm").json(),{onExcessProperty:"error"})
    if (activation.version!==draft) throw Error("Changed candidate")
    console.log("Verified",await confirm(activation,ask))
    const markdown = await Bun.file(".lint-anything/learning/recovery.md").text()
    const fixture = import.meta.dir+"/candidate.md"
    if (live && !await Bun.file(fixture).exists()) await Bun.write(fixture,markdown)
    if (await Bun.file(fixture).text()!==markdown) throw Error("Changed recovery condition")
  } else if (!live) throw Error("No verification examples")
} finally {process.chdir(cwd); await rm(root,{recursive:true,force:true})}
