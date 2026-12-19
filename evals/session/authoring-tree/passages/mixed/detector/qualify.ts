import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Schema } from "effect"
import { Refine, refine, Confirm, confirm, allowField } from "../../../../../../session/refinements.ts"
import { hash } from "../../../../../../session/rules.ts"
import { recorded, save, live } from "../../../decision.ts"
import { paired, file, type Case } from "../paired.ts"
import { metrics } from "../metrics.ts"
import { controls, variants } from "./controls.ts"

const here = (name:string)=>file("detector/"+name)
const reference = "0c418f2a63da96c4cac6f0c3e2a5e953eb3d15d0"
const input = Schema.decodeUnknownSync(Refine)(await Bun.file(here("correction")).json(),{onExcessProperty:"error"})
const ask = await recorded("passages/mixed/detector/verification")
const cwd = process.cwd()
const dir = await mkdtemp(join(tmpdir(),"learning-qualification-"))
let markdown:string
try {
  process.chdir(dir)
  // Replay failed attempts too. A draft that passes selection must still
  // fail a new contrary example, without publishing any active condition.
  const previous = Schema.decodeUnknownSync(Refine)(await Bun.file(here("second-correction")).json())
  const failed = Schema.decodeUnknownSync(Confirm)(await Bun.file(here("second-confirm")).json())
  if (await refine(previous,ask)!==failed.version) throw Error("Changed earlier draft")
  const rejection = await confirm(failed,ask).then(()=>"published",e=>String(e.message))
  if (!rejection.startsWith("Reserved learning examples failed")) throw Error("Lost activation check: "+rejection)
  const rejected = Schema.decodeUnknownSync(Refine)(await Bun.file(here("rejected")).json())
  const reason = await refine(rejected,ask).then(()=>"selected",e=>String(e.message))
  if (reason!=="No candidate passed the learning examples") throw Error("Lost selection check: "+reason)
  const version = await refine(input,ask)
  const activation = Schema.decodeUnknownSync(Confirm)(await Bun.file(here("confirm")).json(),{onExcessProperty:"error"})
  if (version!==activation.version || await Bun.file(".lint-anything/learning/field.md").exists()) throw Error("Unexpected draft")
  await confirm(activation,ask)
  markdown = await Bun.file(".lint-anything/learning/field.md").text()
  console.log("Verified candidate", version)
  for (const panel of ["unseen","fresh","final"]) {
    const unseen:(Case & {field:number;suppress:boolean})[] = await Bun.file(here(panel)).json()
    if (unseen.length!==12 || unseen.filter(c=>c.suppress).length!==6) throw Error("Expected balanced unseen contrasts")
    const errors = []
    for (const [i,row] of unseen.entries()) {
      const {text,annotation} = row.annotations[row.field-1]!
      const allowed = await allowField({kind:"comment", text:annotation, annotations:[{assistantSelection:text}]},ask)
      if (allowed===row.suppress) errors.push(i)
    }
    console.log(panel,"field errors", errors)
    if (errors.length) process.exitCode=1
  }
} finally { process.chdir(cwd); await rm(dir,{recursive:true,force:true}) }

const names = ["../invites","../offers","blind","controls","confirmation","transfer","final",
  ...["direct/confirmation","direct"].flatMap(folder=>Array.from({length:12},(_,i)=>folder+"/panel-"+i))]
const cases:Case[] = [...(await Promise.all(names.map(name=>Bun.file(file(name)).json()))).flat(), ...controls, ...variants]
if (cases.length!==836 || new Set(cases.map(c=>c.id)).size!==836) throw Error("Invalid regression set")
const identity = hash(JSON.stringify(cases))
if (identity!=="17afe49d19f2f16d") throw Error("Changed paired inputs")
const {evaluate} = await paired(reference,undefined,markdown)
const rows = await evaluate(cases)
const m = metrics(rows)
const changed = rows.filter(r=>!Bun.deepEquals(r.before,r.after))
const report = {metrics:m,changed:changed.map(({id,before,after})=>({id,before:before.keys,after:after.keys}))}
console.log(m,changed.length,"changed")
if (m.lost.length || m.unwanted.length || m.directOrBlocked.length || rows.some(r=>!r.after.checked) ||
    m.extraUSDPerThousand.upper>=.20 || !changed.some(r=>r.id==="confirm-5-10" && r.before.invited && !r.after.invited))
  process.exitCode=1
const result = Bun.file(here("report"))
if (live && !await result.exists()) save(result.name!,report)
else if (!Bun.deepEquals(report,await result.json())) throw Error("Changed regression outcomes")

const installed = Bun.file(".lint-anything/learning/field.md")
if (!process.exitCode && Bun.argv[3]==="adopt" && !await installed.exists()) await Bun.write(installed,markdown)
if (markdown!==await Bun.file(installed.name!).text()) throw Error("Installed condition differs from qualified version")
