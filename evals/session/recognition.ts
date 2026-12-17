// Predeclared calibration, independent of the learning activation cohorts.
import { recognize, type Subject } from "../../session/learning.ts"
import { withModel } from "../../session/model.ts"
import { hash } from "../../session/rules.ts"
import type { Question } from "../../src/decision-model.ts"

const model = "gemini-decision-2"
const existing:Subject = {id:"pr",principle:"Open PRs ready for review.",active:true}
const development = [
  ["Always open PRs ready for review.","direct"],
  ["No, that PR should be ready for review.","candidate"],
  ["Why this change?","none"],
  ["For this PR only please use a draft.","none"],
  ["Only review yesterday's PR. Don't change any files.","none"],
  ["False alarm, allow drafts for maintenance previews.","revise",existing],
  ["In this repository, always use Bun to run tests.","direct"],
  ["When I ask for our deployment date here, always start the reply with the date.","direct"],
  ["You should have tried reproducing that before you edited the file.","candidate"],
  ["Please run the type checker.","none"]
] as const

function revise(q:Question):Question {
  const question=(instructions:string,yes:string,no:string)=>({instructions,criteria:{true:yes,false:no}})
  if (q.instructions.startsWith("Session feedback:")) return question(
    "Session feedback: Does latest tell the assistant what it should do differently, what it should consistently do, or that a session finding was wrong?",
    "A correction about an action, tool, order, or reply, even for one past incident. Also explicit standing preferences or objections to a lint finding.",
    "Just a task, question, code requirement, unqualified praise, or speculation about intent.")
  if (q.instructions.startsWith("Standing instruction:")) return question(
    "Standing instruction: Does latest explicitly tell the assistant what to do in future cases of this kind?",
    "Explicit ongoing policy. Includes words such as always, never, from now on, and general instructions for whenever a condition holds. A narrow condition can be durable.",
    "Advice only about a particular incident, a new task, or ambiguous future scope.")
  if (q.instructions.startsWith("Same session convention?")) return question(
    q.instructions+" Is this feedback about the SAME behavior, even if it asks for an exception or change?",
    "A correction, dispute, change of scope, or reinforcement of this very convention.",
    "Different behavior or topic, even within the same task.")
  return q
}
async function score(sample: readonly [string,string,Subject?], change:boolean) {
  const [text,expected,subject] = sample
  const answers:number[][]=[]
  const at=performance.now()
  const actual=await withModel(ask=>recognize([{kind:"prompt",text}],subject?[subject]:[],async(s,qs)=>{
    const scores=await ask(s,change?qs.map(revise):qs)
    answers.push(scores.map(n=>n===undefined?-1:Math.round(n*1000)/1000))
    return scores
  }))
  return {text,expected,actual:actual?.action??"none",answers,ms:Math.round(performance.now()-at)}
}
if(import.meta.main){
  const file=import.meta.dir+"/recognition-dev.json"
  if(!process.env.GEMINI_API_KEY||await Bun.file(file).exists())throw Error("Expected a configured fresh run")
  Object.assign(process.env,{LINT_ANYTHING_MODEL:model,LINT_ANYTHING_API_KEY:process.env.GEMINI_API_KEY,
    LINT_ANYTHING_ENDPOINT:"https://generativelanguage.googleapis.com/v1beta/decisions"})
  const rows=[]
  for(const sample of development){
    const [baseline,draft]=await Promise.all([score(sample,false),score(sample,true)])
    console.log(baseline.expected,baseline.actual,draft.actual,draft.answers.flat().join(" "))
    rows.push({baseline,draft})
  }
  await Bun.write(file,JSON.stringify({model,fingerprint:hash(await Bun.file(import.meta.path).text()),rows},null,2)+"\n")
}
