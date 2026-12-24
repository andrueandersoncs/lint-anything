// Learning nodes are conditions only. The same matcher, guard evaluator,
// thresholds and graph validation apply. No selector, guidance or action can
// be smuggled into a condition.
import source from "./learning-rules.md" with { type: "text" }
import type { Question } from "../src/decision-model.ts"
import { trace, tracing } from "../src/trace-scope.ts"
import { matches, type Match, type Options } from "./engine.ts"
import { hash, validate } from "./rules.ts"
import type { EntryCondition, Rule } from "./types.ts"
import { scenarioQuestion } from "./scenario.ts"
import type { Ask } from "./model.ts"

type Definition = {
  id: string; parents?: string[]; when?: unknown
  input?: string; match?: string
}
const books = new Map(Array.from(source.matchAll(/^## ([a-z-]+)\n\n```yaml\n([\s\S]*?)\n```/gm),
  m => [m[1]!, m[2]!]))
const inputs = new Set([
  "active","annotated","mixed","prior","product","ordinary","strong","weak","recognized","undecided",
  "several","method","pending","unlinked","confirmed","indirect","standing","proposed","undisputed",
  "independent","bound","uncontested","unchanged","unmatched","uncorrected","objection","initial",
  "proposal","nested","neighbors",
  "standalone","nonlocal","distinct","observable","candidate","inactive","unobservable","practice-offered","single"
])
export function compile(definitions: Definition[], allowedInputs: ReadonlySet<string> = inputs) {
  const questions = new Map<string, Question>()
  const views = new Map<string,string>()
  const dependencies = new Map<string,string[]>()
  const ids = new Set<string>()
  const rules = definitions.map(({id, parents, match, when, input = "turn"},position) => {
    const refs = new Set<string>()
    function guard(test:unknown): EntryCondition {
      if (typeof test==="string") {
        const ref = test.replace(/^(?:no|maybe|possible|unconfirmed)-/,"")
        if (ids.has(ref)) refs.add(ref)
        else if (!allowedInputs.has(test)) throw Error("Unknown or forward observation "+test+" in "+id)
        return {signal:test}
      }
      if (test && typeof test==="object" && Object.keys(test).length===1) {
        if ("all" in test && Array.isArray(test.all)) return {all:test.all.map(guard)}
        if ("any" in test && Array.isArray(test.any)) return {any:test.any.map(guard)}
      }
      throw Error("Invalid learning condition "+id)
    }
    const rule:Rule = {id,parents,position:{publication:0,index:position},match:match ?? "",body:"",when:when === undefined ? undefined : guard(when)}
    if (match) {
      questions.set(id,scenarioQuestion(match))
      views.set(id,input)
    }
    dependencies.set(id,[...refs])
    ids.add(id)
    return rule
  })
  return {rules,questions,views,dependencies,versions:validate(rules),version:hash(JSON.stringify(definitions))}
}
const compiled = new Map<string,ReturnType<typeof compile>>()
function graph(name:string) {
  if (!compiled.has(name)) {
    const section = books.get(name)
    if (!section) throw Error("Unknown learning graph "+name)
    compiled.set(name,compile(Bun.YAML.parse(section) as Definition[]))
  }
  return compiled.get(name)!
}

export function checks(name:string) { return graph(name).questions as ReadonlyMap<string,Question> }

export function check(name:string,id:string,index?:number): Question {
  const question = graph(name).questions.get(id)
  if (!question) throw Error("Unknown learning check "+id)
  return index === undefined ? question : {...question,instructions:question.instructions.replace("{index}",()=>String(index))}
}

// A graph may sort, prune or split previously scored questions. Rejoin the
// scores by their exact scenario within this evidence batch, never by order.
export function answered(questions: readonly Question[], scores: readonly (number|undefined)[]): Ask {
  const saved = new Map(questions.map(({instructions},i)=>[instructions,scores[i]]))
  if (questions.length!==scores.length || saved.size!==questions.length)
    throw Error("Ambiguous learning assessment")
  return async (_,batch)=>batch.map(q=>saved.get(q.instructions))
}

export async function route(name:string, ask:Ask, views:Record<string,string>, facts:string[] = [], index?:number, book = graph(name), incremental?: Options["incremental"]) {
  const {rules,questions,dependencies,views:bindings,versions,version} = book
  const nodes = new Map<string,Match>()
  const matched = await matches(rules,[{kind:"prompt"}],async (state,items)=>{
    const scores = await ask(state,items)
    if (scores.length!==items.length || scores.some(s=>s===undefined || !(s>=0 && s<=1)))
      throw Error("Incomplete learning decision")
    return scores
  },{graph:nodes,incremental,thresholds:name==="file-review" ? {match:.6,verdict:.8} : undefined,routing:{
    dependencies,
    input(id) {
      const key = bindings.get(id)!
      if (!Object.hasOwn(views,key)) throw Error("Missing learning evidence "+key)
      return views[key]!
    },
    question:id=>index === undefined ? questions.get(id)! : check(name,id,index),
    observations(results) {
      const signals = [...facts]
      for (const [id,result] of results) {
        signals.push(result===true ? id : result===false ? "no-"+id : "maybe-"+id)
        if (result!==false) signals.push("possible-"+id)
        if (result!==true) signals.push("unconfirmed-"+id)
      }
      return signals
    }
  }},versions)
  if (tracing()) trace("detector",{name,index,version,facts,nodes:rules.map(({id,parents,when,match})=>{
    const item=nodes.get(id)!
    return {id,parents,when,match:match?.replace("{index}",()=>String(index)) || undefined,score:item.score,source:item.source,applicable:matched.get(id)}
  })})
  return {
    has:(id:string)=>matched.get(id)===true,
    decision:(id:string)=>matched.get(id),
    score:(id:string)=>nodes.get(id)?.score
  }
}

// A join over observations already made by the hook must not issue another
// inference request. The same matcher records its reachable branches.
export function combineObservations(name:string, facts:Record<string,boolean>) {
  return route(name,async ()=>{throw Error("Unexpected question during observation join")},{},
    Object.keys(facts).filter(id=>facts[id]))
}
