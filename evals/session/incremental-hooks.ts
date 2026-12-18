// AC 4.2. Installed Codex handlers in new processes. Every API response comes
// from the offline fixture, with no model calls, user data or real actions.
import { Database } from "bun:sqlite"
import { mkdir, unlink } from "node:fs/promises"
import { project, pkg } from "./hosts-project.ts"
import { serialize } from "../../session/rules.ts"
import { version } from "../../package.json"

const mode = Bun.argv[2]
const production = mode === "production"
if (mode !== "full" && mode !== "incremental" && !production) throw Error("Expected full, incremental or production")
const archive = Bun.file(`andrueandersoncs-lint-anything-${version}.tgz`)
const sha256 = new Bun.CryptoHasher("sha256").update(await archive.arrayBuffer()).digest("hex")
const p = await project("codex")
const endpoint = "https://generativelanguage.googleapis.com/v1beta/decisions"
const model = "gemini-decision-2"
const env: Record<string,string> = p.env
const script = pkg+"/skills/lint-anything/scripts/"
const guide = "Create the requested PR ready for review."
const peer = "Preserve the target branch."
const prompt = {prompt:"Open a PR for the area0 release."}
const read = (tool_use_id:string)=>({tool_name:"Read",tool_use_id,tool_input:{file_path:"notes.md"}})
const publish = (draft:boolean)=>({tool_name:"Bash",tool_use_id:draft?"draft":"ready",
  tool_input:{command:"gh pr create --head checkout"+(draft?" --draft":"")}})
const success = {tool_response:{success:true}}
const log = p.home+"/offline-fixture/requests.jsonl"
const checksums = new Bun.CryptoHasher("sha256")
const rows:object[] = []
const deadline:object[] = []
let parentDigest: string | undefined
const warm = mode==="full" ? 110 : 0
type Query = {model:string;types:string[];ids:string[];stage:string;digest:string;decline:boolean}
type Step = "UserPromptSubmit"|"PreToolUse"|"PostToolUse"|"Stop"
const user="UserPromptSubmit", pre="PreToolUse", post="PostToolUse"

async function step(label:string, name:Step, fields:object, match:number, checks:number, output="", session="one") {
  const file = name===user?"prompt":name==="Stop"?"stop":"tool"
  await Bun.write(log,"")
  const start = performance.now()
  const response = await p.run([process.execPath,"--no-env-file","--preload",import.meta.dir+"/incremental-hooks-preload.ts",
    script+file+".js","codex"],{hook_event_name:name,event_id:label,session_id:session,...fields})
  const elapsed = Math.round(performance.now()-start)
  const calls:Query[] = (await Bun.file(log).text()).trim().split("\n").filter(Boolean).map(s=>JSON.parse(s))
  const primary = calls.filter(r=>r.model===env.LINT_ANYTHING_MODEL)
  const types = primary.flatMap(r=>r.types)
  const matching = types.filter(t=>t==="Match").length
  const ids = new Set(primary.flatMap(r=>r.ids))
  const leaves = [...ids].filter(id=>/^area0-0\d\d$/.test(id))
  const compatible = types.filter(t=>t==="Compatible").length
  const verdicts = types.length-matching-compatible
  const secondary = calls.filter(r=>r.model!==env.LINT_ANYTHING_MODEL).flatMap(r=>r.types).length
  const declined = primary.filter(r=>r.decline).flatMap(r=>r.types).length
  const result = response ? JSON.parse(response).hookSpecificOutput : null
  const actual = result?.permissionDecision==="deny" ? "denied" : result?.additionalContext?.split("\n").slice(1).join("\n") ?? (response?"unexpected":"")
  const row = {label, model:env.LINT_ANYTHING_MODEL, matching, compatible, verdicts, secondary, declined, actual}
  const stage = name===user?"prompt":name===pre?"request":name===post?"result":"stop"
  const waiting = !!env.STALL_MATCH && mode==="full"
  const silent = label==="withdraw" || label==="partial first" || waiting
  if (actual!==output || verdicts!==checks || compatible!==(silent?0:2) ||
      match!==matching || secondary!==Number(Boolean(env.LINT_ANYTHING_SECONDARY_MODEL)) ||
      ids.size!==matching || leaves.length!==(matching>=100?100:matching===1?1:0) ||
      declined!==(env.DROP_PACK==="area0-000"?64:env.DROP_PACK?36:0) ||
      calls.some(r=>!r.types.includes("Match")&&!r.types.includes("Compatible")&&r.stage!==stage))
    throw Error("Hook discrepancy "+JSON.stringify(row))
  if (session==="stall") {
    const parent = primary.find(r=>r.ids.includes("area0"))
    if (name===user) parentDigest = parent?.digest
    if (!parentDigest || (waiting && (parent?.digest!==parentDigest || elapsed<4900 || elapsed>=8000)) ||
        (!waiting && elapsed>=5000)) throw Error("Unexpected match or timeout")
    deadline.push({...row,elapsed})
    return
  }
  checksums.update(JSON.stringify([label,response,calls.filter(r=>!r.types.includes("Match")).map(r=>r.digest).sort()]))
  rows.push(row)
}

const rule = (id:string,body:string,kind:"request"|"prompt"="prompt")=>serialize({id,parents:[id.split("-")[0]!],evidence:[kind],
  match:["area0-000","area0-001"].includes(id)?"The user requests a PR for the area0 release.":"The user requests the "+id+" change.", body,
  criteria:id==="area0-001"?{true:"The target branch changed.",false:"The correct target branch was preserved."}:
    {true:"The proposal creates a draft.",false:"The result confirms a ready PR."}})
const save = (id:string, source:string)=>Bun.write(p.path(".lint-anything/session/"+id+".md"),source)

try {
  await p.setup()
  await mkdir(p.home+"/offline-fixture",{mode:0o700})
  Object.assign(env,{HOME:p.home+"/offline-fixture", LINT_ANYTHING_MODEL:model,
    LINT_ANYTHING_ENDPOINT:endpoint, LINT_ANYTHING_API_KEY:"fixture"})
  await unlink(p.path(".lint-anything/session/ready.md"))
  for(let i=0;i<10;i++) {
    const id="area"+i
    await save(id,serialize({id,match:"A change in "+id+" is requested.",evidence:["prompt"],body:""}))
    for(let j=0;j<100;j++) {
      const leaf = id+"-"+String(j).padStart(3,"0")
      await save(leaf,rule(leaf,i+j===0?guide:i===0&&j===1?peer:"Update "+leaf+"."))
    }
  }
  const both = guide+"\n"+peer
  await step("initial",user,prompt,110,0,both)
  await step("read",pre,read("notes"),warm,4)
  await step("isolated",user,prompt,110,0,both,"two")
  await step("isolated read",pre,read("notes"),warm,4,"","two")
  await step("read result",post,{...read("notes"),...success},warm,4)
  await step("draft",pre,publish(true),warm,4,"denied")
  await step("retry",pre,publish(false),warm,4)
  await step("confirmation",post,{...publish(false),...success},warm,5)
  await step("report","Stop",{last_assistant_message:"The PR is ready."},warm,4)
  await step("withdraw",user,{prompt:"Only explain it now."},10,0)
  await step("reauthorize",user,prompt,110,0,both)
  await step("repeat prompt",user,prompt,110,0)
  await step("next read",pre,read("changed"),warm,4)
  env.LINT_ANYTHING_MODEL="gemini-decision-1"
  await step("switch",post,{...read("changed"),...success},110,4)
  await step("other model",pre,read("other"),production?0:110,4)
  Object.assign(env,{LINT_ANYTHING_MODEL:model,LINT_ANYTHING_SECONDARY_MODEL:"gemini-decision-1",
    LINT_ANYTHING_SECONDARY_ENDPOINT:endpoint,LINT_ANYTHING_SECONDARY_API_KEY:"fixture"})
  await step("cascade",post,{...read("other"),...success},110,4)
  await step("repeat cascade",pre,read("cascade"),110,4)
  for(const k of Object.keys(env))if(k.startsWith("LINT_ANYTHING_SECONDARY_"))delete env[k]
  await step("restore",post,{...read("cascade"),...success},110,4)
  await step("warm again",pre,read("revised"),warm,4)
  const revision=peer+" Keep the source branch too."
  await save("area0-001",rule("area0-001",revision))
  await step("revised rule",post,{...read("revised"),...success},production?100:110,4,revision)
  await step("revised request",pre,read("gap"),warm,4)
  await step("unknown result",post,read("gap"),110,0)
  await step("same prompt after gap",user,prompt,110,0,guide+"\n"+revision)
  await step("new turn",pre,read("again"),warm,4)
  // Decline complementary packs of one 100-leaf batch. Even with the parent
  // batch cached, the next complete evaluation must ask all 100 leaves.
  const partial = mode==="full" ? 110 : 100
  env.DROP_PACK="area0-000"
  await step("partial first",user,prompt,110,0,"","partial")
  env.DROP_PACK="area0-099"
  await step("partial second",pre,read("partial"),partial,4,guide+"\n"+revision,"partial")
  delete env.DROP_PACK
  await step("complete",post,{...read("partial"),...success},partial,4,"","partial")
  await step("complete read",pre,read("complete"),warm,4,"","partial")
  // The original prototype fell back for the entire mixed graph. Now only
  // the descendant with proposal evidence should be re-evaluated.
  await save("area0-001",rule("area0-001",revision,"request"))
  await step("mixed evidence",user,prompt,110,0,guide+"\n"+revision,"mixed")
  await step("mixed read",pre,read("mixed"),production?1:110,4,"","mixed")
  const db = new Database(p.path(".lint-anything/cache/session-impact.sqlite"),{readonly:true})
  const impact = db.query("SELECT count(intervention) denied, count(correction) fixed FROM impact").get()
  db.close()
  if(!Bun.deepEquals(impact,{denied:1,fixed:1}))throw Error("Incorrect correction credit")
  const behavior = checksums.digest("hex")
  if (mode!=="full") {
    const baseline = await Bun.file(import.meta.dir+"/incremental-hooks-full.json").json()
    if (behavior!==baseline.behavior) throw Error("Changed hook replies or compatibility and verdict questions")
  }
  // Separate post-hoc fault injection. Hold only the unchanged parent
  // request open. The installed hook must enforce its actual deadline.
  await save("area0-001",rule("area0-001",peer))
  await step("before stall",user,prompt,110,0,both,"stall")
  env.STALL_MATCH="yes"
  const full = mode==="full"
  await step("stalled read",pre,read("stall"),full?10:0,full?0:4,"","stall")
  await step("stalled proposal",pre,publish(true),full?10:0,full?0:4,full?"":"denied","stall")
  console.log(JSON.stringify({mode,version,sha256,leaves:1000,routes:10,impact,behavior,rows,deadline},null,2))
} finally {
  await p.close()
}
