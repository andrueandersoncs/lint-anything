// AC 2.1. One continuous conversation per adapter, including a duplicate
// delivery between distinct turns. This checks installed hook responses.
import { Database } from "bun:sqlite"
import { serialize, hash } from "../../session/rules.ts"
import { configs, project } from "./hosts-project.ts"
import { judge, model, replay, type Scores } from "./receipt-flat-judge.ts"
import { candidate } from "./receipt-flat-rules.ts"
import { turns } from "./receipt-flat-plan.ts"

const path = import.meta.dir + "/receipt-flat-windows.json"
const hosts = ["codex","claude","antigravity"] as const
const fingerprint = hash(JSON.stringify([candidate,turns,hosts]))
type Turn = {prompt:string;received:string[];batches:string[];duplicateSilent:boolean}
type Trial = {model:string; fingerprint:string; decisions:Scores; rows:{
  host:string; deliveries:Turn[]; impact:{rule:string;n:number;sent:number}[]
}[]}

async function live() {
  if (await Bun.file(path).exists()) throw Error("Keep prior observations")
  const trial:Trial = {model,fingerprint,decisions:{},rows:[]}
  const ask = await judge(trial.decisions,candidate,15000)
  for (const host of hosts) {
    const ag = host==="antigravity"
    const history:string[] = []
    const deliveries:Turn[] = []
    const p = await project(host,undefined,(state,qs)=>ask(history,deliveries.at(-1)!.batches)(state,qs))
    try {
      for (const rule of candidate)
        await Bun.write(p.path(".lint-anything/session/"+rule.id+".md"),serialize(rule))
      await p.setup()
      const config = await Bun.file(p.path(configs[host])).json()
      const name = ag ? "PreInvocation" : "UserPromptSubmit"
      const group = config[ag ? "lint-anything" : "hooks"][name][0]
      const cmd = (group.hooks?.[0] ?? group).command
      if (!cmd.includes("skills/lint-anything/scripts/prompt.js")) throw Error("Unexpected hook")
      for (const {prompt} of turns) {
        history.push(prompt)
        const row:Turn = {prompt,received:[],batches:[],duplicateSilent:false}
        deliveries.push(row)
        const event = ag ? {
          hookEventName:name,conversationId:"windows",invocationNum:0,initialNumSteps:history.length,lastUserInput:prompt
        } : {hook_event_name:name,session_id:"windows",turn_id:"turn-"+history.length,prompt}
        const invoke = async () => JSON.parse(await p.run(["sh","-c",cmd],event) || "{}")
        const out = await invoke()
        const text = ag ? out.injectSteps?.[0]?.systemMessage?.systemMessage : out.hookSpecificOutput?.additionalContext
        for (const r of candidate)
          for (const _ of (text??"").split(r.body).slice(1)) row.received.push(r.id)
        const before = row.batches.length
        row.duplicateSilent = !Object.keys(await invoke()).length && before===row.batches.length
      }
      const db = new Database(p.path(".lint-anything/cache/session-impact.sqlite"),{readonly:true})
      const impact = db.query<{rule:string;n:number;sent:number},[]>(
        "SELECT rule,count(*) n,sum(sent) sent FROM impact WHERE kind='match' GROUP BY rule"
      ).all()
      db.close()
      trial.rows.push({host,deliveries,impact})
      await Bun.write(path,JSON.stringify(trial,null,2)+"\n")
    } finally { await p.close() }
  }
  return trial
}
const trial:Trial = Bun.argv[2]==="live" ? await live() : await Bun.file(path).json()
if (trial.fingerprint!==fingerprint || trial.model!==model || trial.rows.length!==hosts.length)
  throw Error("Incomplete window check")
for (const [i,host] of hosts.entries()) {
  const row = trial.rows[i]!
  if (row.host!==host || row.deliveries.length!==turns.length) throw Error("Missing deliveries")
  let windows = 0, exact = 0, duplicates = 0
  for (const [j,t] of row.deliveries.entries()) {
    const label = turns[j]!
    if (t.prompt!==label.prompt || !t.batches.length || t.batches.some(k=>!trial.decisions[k]))
      throw Error("Unobserved prompt")
    const intent = trial.decisions[t.batches[0]!]!.scores[candidate.findIndex(r=>r.id==="intent")]
    const active = await replay(trial.decisions,candidate,turns.slice(0,j+1).map(t=>t.prompt),t.batches)
    if (Bun.deepEquals(active,j===2?[]:["intent"]) && intent!=null && (j===2 ? intent<=0.2 : intent>=0.8)) windows++
    if (Bun.deepEquals(t.received,label.expected)) exact++
    if (t.duplicateSilent) duplicates++
  }
  console.log(host,{windows,exact,duplicates,impact:row.impact})
}
console.log("input tokens",Object.values(trial.decisions).reduce((n,b)=>n+b.inputs,0))
