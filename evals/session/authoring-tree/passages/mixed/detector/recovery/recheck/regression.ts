// Historical ledger. The current package runs against both panels in precision/regression.ts.
// Keep every first-exposure miss and false positive visible. Compare with
// the immediate predecessor and isolate the learned nomination condition.
import { paired, file, type Case } from "../../../paired.ts"
import { metrics, type Row } from "../../../metrics.ts"
import { live, save } from "../../../../../decision.ts"
const dir = "detector/recovery/recheck/"
const read = (name:string)=>Bun.file(file(dir+name)).json()
const inputs:Case[] = (await Promise.all(Array.from({length:12},(_,i)=>read("panel-"+i)))).flat()
const frozen:Row[] = await read("independent")
const field = await Bun.file(".lint-anything/learning/field.md").text()
const recovery = await Bun.file(import.meta.dir+"/../candidate.md").text()
const rows = await (await paired("cbf628b","b0dbe73",field,recovery)).evaluate(inputs)
const isolated = await (await paired("b0abd53","b0abd53",field)).evaluate(inputs)
if (inputs.length!==144 || rows.some((r,i)=>r.id!==frozen[i]?.id || r.eligible!==frozen[i]?.eligible ||
    !Bun.deepEquals(isolated[i]!.before,isolated[i]!.after))) throw Error("Changed tasks or nondeterministic replay")
const changes = (before:Row[],after:Row[])=>metrics(after.map((row,i)=>({...row,before:before[i]!.after})))
const comparison = metrics(rows)
const isolation = changes(isolated,frozen)
const current = changes(frozen,rows)
console.log({comparison,isolation,current})
const record = {comparison,isolation,changes:rows.filter(r=>!Bun.deepEquals(r.before,r.after))}
const path = file(dir+"comparison")
if (live && !await Bun.file(path).exists()) save(path,record)
else if (!Bun.deepEquals(record,await read("comparison"))) throw Error("Inspect changes against both references")
if (current.lost.length || current.added.length || current.directOrBlocked.length ||
    rows.some(r=>!r.after.checked)) throw Error("New regression on the second panel")
