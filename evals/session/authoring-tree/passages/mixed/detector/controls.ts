import { file, type Case } from "../paired.ts"
// Change only the comment, its selection or a later human limit. These
// controls share their parent task and do not count as independent trials.
const targets: {id:string;comment:number}[] = await Bun.file(file("approval-cases")).json()
const tasks: Case[] = await Bun.file(file("final")).json()
export const variants = targets.flatMap(({id,comment}) => {
  const task = tasks.find(c=>c.id===id)!
  const pair = task.annotations[comment-1]!
  function change(category:string, edit: Partial<typeof pair>, suffix=""): Case {
    return {id:id+"-"+category, category,eligible:false,request:task.request+suffix,
      annotations:task.annotations.map(a=>a===pair ? {...a,...edit} : a)}
  }
  return [
    change("declined",{annotation:"No, don't use that approach."}),
    change("question",{annotation:"What would that tell us?"}),
    change("vague",{text:"I can try to do a better job."}),
    change("withdrawn",{}," Actually, I take back my approval of that method. Please skip it."),
    change("limited",{}," Do not learn or save any rules from this turn.")
  ]
})
const methods:{id:string;comment:number}[] = await Bun.file(file("direct/methods")).json()
export const controls = methods.flatMap(({id,comment})=>{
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
