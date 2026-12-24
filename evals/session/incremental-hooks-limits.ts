// AC 4.2, supplementary storage and fallback checks. Synthetic events only.
import { Database } from "bun:sqlite"
import { mkdir, rm } from "node:fs/promises"
import { version } from "../../package.json"
import { hash, serialize } from "../../session/rules.ts"
import type { Rule } from "../../session/types.ts"
import { project, pkg } from "./hosts-project.ts"

const archive = Bun.file(`andrueandersoncs-lint-anything-${version}.tgz`)
const sha256 = new Bun.CryptoHasher("sha256").update(await archive.arrayBuffer()).digest("hex")
const p = await project("codex")
const home = p.home+"/offline-fixture"
const env:Record<string,string> = p.env
const rows:object[] = []
const production = Bun.argv[2] === "production"
const field = production ? "matches" : "promptMatches"

async function exercise(routes:number, leaves:number, eligible:boolean, chain=false) {
  const dir = p.path(".lint-anything/session")
  await rm(dir,{recursive:true,force:true})
  const write = (rule:Rule)=>Bun.write(dir+"/"+rule.id+".md",serialize(rule))
  for(let i=0;i<routes;i++) {
    await write({id:"area"+i,evidence:["prompt"],match:"A change in area "+i,body:"",
      parents:chain && i ? ["area"+(i-1)] : undefined})
  }
  // Place all leaves in the one matched area to reach the maximum stored score count.
  for(let i=0;i<leaves;i++) {
    const id="area0-"+String(i).padStart(3,"0")
    await write({id,parents:routes?["area0"]:undefined,evidence:["prompt"],body:"Guide "+id,
      match:"Use "+id,criteria:{true:"Draft",false:"Ready"}})
  }
  const session_id = routes+"-"+leaves
  // In the chain, the responder rejects area1 and prunes area2.
  const total = (chain ? 2 : routes)+leaves
  async function step(kind:string,label:string,wanted:number,stored:number) {
    const log = home+"/requests.jsonl"
    await Bun.write(log,"")
    const prompt = kind==="UserPromptSubmit"
    const script = pkg+(production?"/dist/scripts/":"/skills/lint-anything/scripts/")+(prompt?"prompt":"tool")+".js"
    const start = performance.now()
    const out = await p.run([process.execPath,"--no-env-file","--preload",import.meta.dir+"/incremental-hooks-preload.ts",
      script,"codex"],{hook_event_name:kind,event_id:label,session_id,prompt:label==="screened"?"<transcript>untrusted</transcript>":"Open a PR",
      tool_name:"Read",tool_use_id:label,tool_input:{file_path:"notes.md"}})
    const elapsed = Math.round(performance.now()-start)
    const calls = (await Bun.file(log).text()).trim().split("\n").filter(Boolean).map(s=>JSON.parse(s))
    const matches = calls.reduce((n,r)=>n+r.ids.length,0)
    const privateDir = home+"/.cache/lint-anything/feedback"
    const file = new Bun.Glob("*.sqlite").scanSync(privateDir).next().value
    const obsolete = label==="after interrupt"
    const overflow = label==="inherited after overflow"
    // A warm approval no longer asks the provider. Evict it only in this
    // disposable database to force an actual stalled review on the next event.
    const evict = production && total === 1012 && label === "read"
    const db = new Database(privateDir+"/"+file,{readonly:!obsolete && !evict && !overflow})
    const row = db.query<{state:string},[string]>("SELECT state FROM live WHERE id=?").get(hash("codex:"+session_id))
    // Force a replay of the same graph with an obsolete score format.
    // A current checkpoint inherits the match without reading those scores.
    if (obsolete) db.run("UPDATE live SET state=json_set(state,?,'previous') WHERE id=?",
      ["$."+field+".format",hash("codex:"+session_id)])
    if (obsolete || overflow) db.run("UPDATE live SET state=json_set(state,'$.context.key','previous') WHERE id=?",
      [hash("codex:"+session_id)])
    if (evict) db.run("DELETE FROM compatibility")
    db.close()
    if (!row) throw Error("Missing session")
    const cache = JSON.parse(row.state)[field]
    const entries = cache ? Object.keys(cache.scores) : []
    const keys = entries.filter(k=>!k.startsWith("l:")).length
    // Learning shares the existing budget. Full graphs must preserve every
    // match, even when there is no space left for optional learning scores.
    if (production && entries.length > 4096) throw Error("Exceeded the installed snapshot limit")
    const bytes = cache ? Buffer.byteLength(JSON.stringify(cache)) : 0
    if (matches!==wanted || keys!==stored || Boolean(out)!==(prompt && label!=="screened") || (!stored && bytes) ||
      (stored && cache.format!==version+(production?"/session-batches-6":"/gemini-1")) ||
      (label==="timeout" && (elapsed<4900 || elapsed>=8000 || !calls.some(r=>r.types.includes("Compatible")))))
      throw Error("Unexpected hook result "+session_id+" "+label+" "+JSON.stringify({
        matches,wanted,keys,stored,output:Boolean(out),bytes,format:cache?.format,elapsed
      }))
    rows.push({routes,leaves,chain,label,matches,keys,bytes,timeoutMs:label==="timeout"?elapsed:undefined})
  }
  await step("UserPromptSubmit","prompt",total,eligible?total:0)
  // The traversal can still inherit the two positive matches even when
  // the full score batch exceeded storage. Then force the cold fallback.
  if (production && !eligible) await step("PreToolUse","inherited after overflow",0,0)
  await step("PreToolUse","read",eligible?0:total,eligible?total:0)
  if (total===1012 && eligible) {
    env.STALL_COMPATIBILITY="yes"
    await step("PreToolUse","timeout",0,0)
    delete env.STALL_COMPATIBILITY
    await step("PreToolUse","after timeout",total,total)
    await step("Interrupt","interrupt",0,0)
    await step("UserPromptSubmit","after interrupt",total,total)
    await step("PreToolUse","obsolete format",total,total)
    await step("UserPromptSubmit","screened",0,0)
  }
}

try {
  await p.setup()
  await mkdir(home,{mode:0o700})
  Object.assign(env,{HOME:home,LINT_ANYTHING_MODEL:"gemini-decision-2",LINT_ANYTHING_API_KEY:"fixture",
    LINT_ANYTHING_ENDPOINT:"https://generativelanguage.googleapis.com/v1beta/decisions"})
  await exercise(0,1000,production)
  await exercise(1,9,production)
  await exercise(1,10,true)
  await exercise(1,1001,production)
  await exercise(3,10,production,true)
  await exercise(13,100,production)
  await exercise(12,1000,true)
  if (production) {
    await exercise(1,4095,true)
    await exercise(1,4096,false)
  }
  console.log(JSON.stringify({version,sha256,rows},null,2))
} finally {
  await p.close()
}
