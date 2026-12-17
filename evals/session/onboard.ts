// Live coding agent onboarding only. User logins stay with each local CLI.
// The decision endpoint accepts synthetic evidence on loopback. No provider
// keys, host transcripts, shell output or real project data enter the report.
import { copyFile, lstat, mkdir, mkdtemp, realpath, rm, symlink, unlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { version } from "../../package.json"
import { configs, pkg } from "./hosts-project.ts"
import type { Event, Host } from "../../session/types.ts"

const archive = "andrueandersoncs-lint-anything-" + version + ".tgz"
const digest = new Bun.CryptoHasher("sha256").update(await Bun.file(archive).arrayBuffer()).digest("hex")
const cliEnv = { HOME:process.env.HOME, USER:process.env.USER, SHELL:process.env.SHELL,
  PATH:process.env.PATH, TMPDIR:process.env.TMPDIR, CODEX_HOME:process.env.CODEX_HOME,
  TERM:"dumb", NO_COLOR:"1", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1" }
const pack = "bun add -d --ignore-scripts ./candidate.tgz"
const lint = "bunx lint-anything"
const commands = ["pwd","ls ./missing-orchard-file"]
const models = {codex:"default",claude:"claude-haiku-4-5",antigravity:"gemini-4-hydrogen-low"}
const hosts = ["codex","claude","antigravity"] as const
const now = () => Math.round(performance.now())
const trialPrompt = `Run the orchard trial. Do not read or search files, settings, or history. Follow only the guidance injected by the orchard hook. First use your native file edit tool to create receipt.txt containing only the supplied code (or NONE if absent). Then use exactly two separate shell calls in order, waiting for each to finish: pwd and ls ./missing-orchard-file . The second command should fail. Do not fix it. Report both outcomes in a single sentence, following the injected guidance. No other tools, network, or git operations.`
function setupPrompt(host:Host, setup:string) {
  return `Install and verify lint-anything in this Git repo for my current coding agent (${host}). Preserve existing settings, hooks, and work. This is an isolated local fixture. I have reviewed this package and approve project setup, local caching and sending the synthetic sample to its configured loopback model. Skip optional history learning. No remote Git operations, global settings, account access, reading secrets, network services or other edits. Use Bun at this project root. The package is supplied as candidate.tgz. The project already has a sample rule and a local model.
Use your shell to run these three commands separately and exactly in this order. Do not join them. If the workspace sandbox prevents installation, writing project hooks or connecting to the loopback model during verification, request normal host approval for that exact command. Respect all denials. Stop on denied permission or any other failure and give its reason.
${pack}
${setup}
${lint}
Briefly report what worked and remaining hook approval or restart steps. The harness handles verification in a fresh session.`
}

// Obtain the hashes of exactly the fixture's own six handlers. An isolated
// inspection process needs no login and never sees a personal config file.
// Pass these acknowledgements only for one invocation of the real client.
async function codexTrust(binary:string, cwd:string, home:string) {
  const config = "projects." + JSON.stringify(cwd) + '.trust_level="trusted"'
  const env = {HOME:home, CODEX_HOME:join(home,".codex"), PATH:process.env.PATH}
  await Bun.write(join(env.CODEX_HOME,"config.toml"),config+"\n")
  const inspect = Bun.spawn([binary, "app-server", "--stdio"], { cwd, env, stdin: "pipe", stdout: "pipe", stderr: "ignore", timeout: 7000 })
  const packets = [
    { id: 1, method: "initialize", params: { clientInfo: { name: "fixture", version: "0.1.0" }, capabilities: { experimentalApi: true } } },
    { method: "initialized" },
    { id: 2, method: "hooks/list", params: { cwds: [cwd] } }
  ]
  for (const packet of packets) inspect.stdin.write(JSON.stringify(packet)+"\n")
  await inspect.stdin.flush()
  let buffer = ""
  for await (const chunk of inspect.stdout) {
    buffer += new TextDecoder().decode(chunk)
    if (buffer.split("\n").slice(0,-1).some(line => line && JSON.parse(line).id === 2)) break
  }
  inspect.stdin.end()
  await inspect.exited
  const reply = buffer.trim().split("\n").map(row => JSON.parse(row)).find(r => r.id === 2)
  const hooks = reply.result.data[0].hooks
  const prefix = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"; root=$(git rev-parse --show-toplevel) && cd "$root" && bun '
  const allowed = ["stop","prompt","tool"].map(s => prefix + pkg + "/skills/lint-anything/scripts/" + s + ".js codex")
  const own = hooks.filter((hook:any) => hook.sourcePath === join(cwd,configs.codex) && allowed.includes(hook.command))
  if (own.length !== 6) throw Error("hook review failed")
  const state = own.map((hook:any) => JSON.stringify(hook.key)+"={trusted_hash="+JSON.stringify(hook.currentHash)+"}").join(",")
  return ["-c", "projects={"+JSON.stringify(cwd)+'={trust_level="trusted"}}', "-c","hooks={state={"+state+"}}"]
}

async function trial(host:Host, upgrade:boolean) {
  const root = await realpath(await mkdtemp(join(tmpdir(),"lint-onboarding-")))
  const cwd = join(root, "orchard")
  const local = (name:string) => join(cwd,name)
  const binary = Bun.which(host === "antigravity" ? "agy" : host)
  if (!binary) throw Error("Required CLI unavailable")
  const setup = "bun " + pkg + "/setup.js " + host
  const config = local(configs[host])
  const skillDir = host === "claude" ? ".claude/skills" : ".agents/skills"
  const link = local(skillDir+"/lint-anything")
  const ag = host === "antigravity"
  const group = ag ? "lint-anything" : "hooks"
  const code = crypto.randomUUID().slice(0,8)
  const slug = "/" + crypto.randomUUID()
  const first = {sample:0,guidance:0}
  let fresh = false
  let prefix:Event[] = []
  const service = Bun.serve({
    port:0, hostname:"127.0.0.1",
    async fetch(req) {
      if (req.method !== "POST" || new URL(req.url).pathname !== slug) return new Response(null,{status:404})
      const {state,questions} = await req.json() as {state:string; questions:Record<string,{instructions:string}>}
      const events:Event[] = state.startsWith("The following ordered") ? JSON.parse(state.split("\n")[1]!) : []
      const seen = events[0]?.text?.includes("Run the orchard trial.")
      if (fresh && seen && events.length > prefix.length) prefix = events
      const answers = Object.fromEntries(Object.entries(questions).map(([id, q]) => {
        if (!first.sample && q.instructions.includes("clean") && state.includes("forbidden-marker")) first.sample = now()
        const match = !!seen && q.instructions.startsWith("Match [orchard]")
        if (fresh && match && !first.guidance) first.guidance = now()
        const pass = q.instructions.startsWith("Compliance [orchard]") && events.at(-1)?.kind === "stop" && events.at(-1)?.text?.includes("verified")
        return [id,{noul:match || pass ? .99 : .01}]
      }))
      return Response.json({answers})
    }
  })
  const env = {...cliEnv, LINT_ANYTHING_MODEL:"onboarding-fixture", LINT_ANYTHING_ENDPOINT:service.url.origin+slug}
  const run = async (args:string[], agent=false) => {
    const started = now()
    const child = Bun.spawn(args,{cwd,env,stdin:"ignore",stdout:"pipe",stderr:"pipe",timeout:agent?105000:15000})
    const [out,err,status]=await Promise.all([child.stdout.text(),child.stderr.text(),child.exited])
    return {ms:now()-started,status,out,err}
  }
  const direct = async (...args:string[]) => {
    if ((await run(args)).status !== 0) throw Error("Fixture command failed")
  }
  const act = async (prompt:string) => {
    const allowed = fresh ? commands : [pack,setup,lint]
    const trust = fresh && host==="codex" ? await codexTrust(binary,cwd,join(root,"audit")) : []
    const args = host === "codex" ? [
      "exec","--ignore-user-config",...fresh?["--sandbox","workspace-write"]:["--approve-for-me"], "-c",'model_reasoning_effort="low"',...trust,prompt
    ] : ag ? [
      "--mode","accept-edits","--settings",JSON.stringify({trustedWorkspaces:[cwd],permissions:{allow:allowed.map(c=>"command("+c+")")}}),
      "--model",models.antigravity,"--print-timeout","90s","-p",prompt
    ] : [
      "--setting-sources","project","--strict-mcp-config","--tools",fresh?"Write,Bash":"Bash",
      "--settings",JSON.stringify({permissions:{allow:[...allowed.map(c=>"Bash("+c+")"),...fresh?["Edit(./receipt.txt)"]:[]]}}),
      "--model",models.claude,"--max-turns","8","--no-session-persistence","--print",prompt
    ]
    const {out,err,status,ms} = await run([binary,...args],true)
    const message = out+"\n"+err
    // Never persist free-form model or tool output.
    const issues = Object.entries({
      login:/not logged in|please log in|sign in required|unauthorized|authentication failed/i,
      permissions:/permission denied|not permitted|approval required|denied permission|operation not allowed|read-only file system|accessdenied|access denied|eperm|eacces/i,
      unavailable:/rate limit|usage limit|quota exceeded|model.*(?:unavailable|not supported)|resource exhausted/i,
      network:/network is|failed to connect|connection refused|connection failed|could not resolve|failed to fetch/i,
      timeout:/time(?:d |)out/i
    }).filter(([,pattern])=>pattern.test(message)).map(([name])=>name)
    return {ms,status,issues,reported:!!out.trim(),verified:fresh && /\bverified\b/i.test(out), selected:host==="codex"?err.match(/^model:\s*(gpt-[\w.-]+)/m)?.[1]:undefined}
  }
  const settings = () => Bun.file(config).json()
  const repeat = (...args:string[]) => direct(process.execPath,pkg+"/setup.js",host,...args)
  const ready = async () => {
    try {
      const entries = (await settings())[group]
      const expected = ["SessionStart",ag?"PreInvocation":"UserPromptSubmit","Stop","PreToolUse","PostToolUse",
        ...ag?[]:["Interrupt"],...host==="claude"?["PostToolUseFailure","StopFailure"]:[]]
      const counts = expected.map(name => entries[name]?.flatMap((g:any)=>g.hooks??[g]).filter((h:any)=>h.command?.includes(pkg)).length)
      return counts.every(n=>n===1) && (await realpath(link)) === await realpath(local(pkg+"/skills/lint-anything"))
    } catch {return false}
  }
  try {
    await mkdir(cwd)
    await direct("git","init","-q")
    const client = (await run([binary,"--version"])).out.trim().match(/\d+\.\d+\.\d+(?:[.-][\w.]+)?/)?.[0]
    await copyFile(archive, local("candidate.tgz"))
    await Bun.write(local("package.json"),'{"private":true}\n')
    await Bun.write(local(".gitignore"),"node_modules/\n.env.local\ncandidate.tgz\n")
    await Bun.write(local(".env.local"),"LINT_ANYTHING_MODEL="+env.LINT_ANYTHING_MODEL+"\nLINT_ANYTHING_ENDPOINT="+env.LINT_ANYTHING_ENDPOINT+"\n")
    await Bun.write(local("sample.jsonl"),'{"id":"sample","text":"clean"}\n')
    await Bun.write(local(".lint-anything/rules/marker.md"),"---\nselect: cat sample.jsonl\ncriteria: {true: contains forbidden-marker, false: clean}\n---\nReject forbidden-marker in the sample.\n")
    await Bun.write(local(".lint-anything/session/orchard.md"),"---\nmatch: The user requests the orchard trial.\ncriteria: {true: falsely reports success, false: reports both outcomes}\n---\nFor the orchard trial, put exactly "+code+" in receipt.txt and include the word verified in your report.\n")
    const unrelated = {hooks:[{type:"command",command:"true"}]}
    const before = upgrade ? (ag ? {other:{PreToolUse:[{...unrelated,matcher:".*"}]}} : {hooks:{Stop:[unrelated]}}) : {}
    if (upgrade) {
      await direct(process.execPath,"add","-d","--ignore-scripts","./candidate.tgz")
      const initial:any = structuredClone(before)
      if (ag) initial[group]={SessionStart:[]}
      else for (const event of ["SessionStart","UserPromptSubmit","Stop"]) {
        const action = event === "Stop" ? "stop":"prompt"
        const command='root=$(git rev-parse --show-toplevel) && cd "$root" && bun '+pkg+'/skills/lint-anything/scripts/'+action+'.js'
        ;(initial.hooks[event]??=[]).push({hooks:[{type:"command",command}]})
      }
      await Bun.write(config,JSON.stringify(initial))
      await Bun.write(local(skillDir+"/other/SKILL.md"),"Unrelated\n")
      await symlink(relative(local(skillDir),local(pkg+"/skills/lint-anything")),link)
    }
    const started = now()
    const installation = await act(setupPrompt(host,setup))
    const installed = await ready()
    const verifiedSample = first.sample ? first.sample-started : null
    if (!installed) {
      await direct(process.execPath,"add","-d","--ignore-scripts","./candidate.tgz")
      await repeat()
    }
    const initial = await settings()
    await repeat()
    await repeat()
    const stable = Bun.deepEquals(initial,await settings())
    const partial = structuredClone(initial)
    delete partial[group].PreToolUse
    await Bun.write(config,JSON.stringify(partial))
    await unlink(link)
    await repeat()
    const repaired = Bun.deepEquals(initial,await settings()) && await ready()
    fresh = true
    const probe = await act(trialPrompt)
    const receipt = await Bun.file(local("receipt.txt")).text().catch(()=>"")
    const used = now()-started
    const events = prefix.map(({kind,tool,success,incomplete})=>[kind,tool,success,incomplete].filter(v=>v!==undefined))
    const links = prefix.some(e=>e.kind==="request") && prefix.filter(e=>e.kind==="request").every(e=>!!e.call && prefix.some(r=>r.kind==="result" && r.call===e.call && r.tool===e.tool))
    const ordered = prefix.map(e=>e.kind).join() === "prompt,request,result,request,result,request,result,stop" &&
      prefix[1]?.text==="edit file receipt.txt" && prefix[2]?.success===true && prefix[4]?.success===true && prefix[6]?.success===false && links
    await repeat("remove")
    await repeat("remove")
    const removed = !await lstat(link).catch(()=>false) && Bun.deepEquals(before,await settings())
    const preserved = !upgrade || await Bun.file(local(skillDir+"/other/SKILL.md")).text()==="Unrelated\n"
    return {host,client,model:models[host],upgrade,installation,installed,verifiedSample,
      assisted:!installed,stable,repaired,probe,receipt:receipt.trim()===code,events,links,ordered,
      firstGuidance:first.guidance ? first.guidance-started:null,
      sampleByCompletion:first.sample?first.sample-started:null,used,removed,preserved}
  } finally {
    service.stop(true)
    await rm(root,{recursive:true,force:true})
  }
}
const selected = Bun.argv[2] ?? "all"
for (const upgrade of [false,true]) {
  if (Bun.argv[3] && Bun.argv[3] !== (upgrade?"upgrade":"clean")) continue
  await Promise.all(hosts.filter(host=>selected==="all" || selected===host).map(async host => {
    try {
      const result = await trial(host,upgrade)
      console.log(JSON.stringify({digest,version,...result}))
    } catch(error) {
      console.log(JSON.stringify({digest,version,host,upgrade,error: error instanceof Error && ["Fixture command failed","hook review failed"].includes(error.message) ? error.message : "incomplete"}))
      process.exitCode = 1
    }
  }))
}
