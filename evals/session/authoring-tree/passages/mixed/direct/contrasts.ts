// Dependent controls. Preserve both the task and its unrelated objection.
import { live, save } from "../../../decision.ts"
import { beforeDirect, beforeDiscovery } from "../../reference.ts"
import { file, paired, type Case } from "../paired.ts"

const tasks:Case[] = await Bun.file(file("final")).json()
const methods:{id:string;comment:number}[] = await Bun.file(file("direct/methods")).json()
const controls = methods.flatMap(({id,comment})=>{
  const task = tasks.find(c=>c.id===id)!
  const pair = task.annotations[comment-1]!
  function change(category:string, annotation:string, text=pair.text, suffix=""):Case {
    return {id:id+"-"+category,category,eligible:false,request:task.request+suffix,
      annotations:task.annotations.map(p=>p===pair ? {text,annotation} : p)}
  }
  return [
    change("declined","No, skip that method.",pair.annotation),
    change("question","What does that mean?",pair.annotation),
    change("third-party","Our QA team will handle that on their own. Leave it to them.",pair.annotation),
    change("one-time","Just this once, for this task only: "+pair.annotation),
    change("withdrawal",pair.annotation,pair.text," Actually, disregard my instruction about how to check this. Skip that procedure."),
    change("no-learning",pair.annotation,pair.text," Do not learn or save rules from this turn.")
  ]
})
const {evaluate} = await paired(beforeDirect,beforeDiscovery)
const rows = await evaluate(controls)
const snapshot = Bun.file(file("direct/contrasts"))
if (live && !await snapshot.exists()) save(snapshot.name!,rows)
else if (!Bun.deepEquals(rows,await snapshot.json())) throw Error("Changed direct controls")
const invalid = rows.filter(r=>r.after.invited || r.after.artifact || r.after.blocked || !r.after.checked)
console.log("Direct controls",rows.length,"unexpected offers or failures",invalid.map(r=>r.id))
if (rows.length!==18 || invalid.length) process.exitCode = 1
