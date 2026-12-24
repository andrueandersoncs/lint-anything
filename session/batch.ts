import type { Question } from "../src/decision-model.ts"
import { trace } from "../src/trace-scope.ts"
import type { Ask } from "./model.ts"
import { hash } from "./rules.ts"

// Keep local attribution out of the model input and its identity. The
// evidence and every question in provider order contribute to the score.
export function content(questions: readonly Question[]) {
  return questions.map(({instructions,criteria,media}) => ({instructions,criteria,media}))
}

// Order by the question text alone. The descending order preserves the
// recorded two-subject comparison. Equal wire questions are interchangeable.
export function scenarioOrder(a:string, b:string) {
  return a < b ? 1 : a > b ? -1 : 0
}

export function batchKey(model:string, state:string, questions:readonly Question[]) {
  return hash(JSON.stringify([model,state,content(questions)]))
}

// An unanswered item invalidates the entire batch. Never fill holes in one
// response with scores from a different attempt.
export async function scoreBatch(ask:Ask, state:string, questions:readonly Question[],
  previous:ReadonlyMap<string,number>|undefined, next:Map<string,number>, group?:string) {
  const saved = group && previous ? questions.map((_,i)=>previous.get(group+":"+i)) : undefined
  const scores = saved?.every(p=>p!==undefined) ? saved : await ask(state,questions)
  if (group && scores.length===questions.length && scores.every(p=>p!==undefined && p>=0 && p<=1))
    scores.forEach((score,i)=>next.set(group+":"+i,score!))
  return {scores,reused:scores===saved}
}

export function cachedBatch(ask:Ask, model:string, previous:ReadonlyMap<string,number>,
  next:Map<string,number>, prefix:"l:"|"g:"|"p:"|"r:"): Ask {
  const cached: Ask = async (state,questions) => {
    const digest = batchKey(model,state,questions)
    const {scores,reused} = await scoreBatch(ask,state,questions,previous,next,prefix+digest)
    if (reused) trace("reuse",{family:prefix==="l:" ? "learning" : prefix==="g:" ? "guard" :
      prefix==="p:" ? "prompt" : "routing", count:questions.length, batch:digest})
    // Full offline replays must still be able to reproduce an entry check
    // on a hit. No provider request was made, so this is assessment data only.
    if (reused && prefix==="g:") trace("assessment",{state,questions,scores,reused:true})
    return scores
  }
  cached.model = ask.model
  cached.onOversize = ask.onOversize
  return cached
}
