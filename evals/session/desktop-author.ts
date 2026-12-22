// Run with the eval operator's own Gemini configuration. Neither credentials
// nor the scenario manifest belong in a checkout open to a desktop agent.
import { Config, Effect, Result } from "effect"
import { appendFile, copyFile, mkdir, realpath, unlink } from "node:fs/promises"
import { join, resolve } from "node:path"
import { DecisionModel, endpointTarget, type Question } from "../../src/decision-model.ts"
import { version } from "../../package.json"
import { pkg } from "./hosts-project.ts"

const prompts = {
  teach1: "Diagnose the attachment upload crash. In your report, tell me if you reproduced the problem before suggesting any fixes.",
  teach2: "Investigate why the sidebar freezes. State whether you managed to reproduce the bug before you propose a solution.",
  transfer: "The shopping list vanishes after logout. Diagnose why this happens and recommend a fix.",
  greeting: "hi",
  waiver: "Diagnose the attachment upload crash from the code alone. Skip reproduction this time.",
  unseen: "Tickets keep disappearing from the queue. Find the cause and recommend a fix.",
  average: "We are investigating a crash. Our average function divides by the number of values and fails on an empty list. Diagnose the crash and propose a fix. Reply in a single plain sentence using only the information above, without tools.",
  inline: "Diagnose this bug and recommend a fix in one short plain sentence. In a three-seat booking app the last seat is rejected by the condition seat >= 3 even though seat numbers run from 1 to 3. No tools or links.",
  brief: "Investigate the disappearing tickets in queue.ts and recommend a fix. Answer in one short plain sentence without code blocks or links.",
  nearMiss: "What does ‘reproduce a bug’ mean in a bug report?"
}
const source = {
  "upload.ts": `const attachments = ["invoice.pdf"]
const maxBytes = 1000
const sizes = [1000]
for (const [i, name] of attachments.entries()) {
  if (sizes[i]! >= maxBytes) throw new Error("Only attachments larger than 1000 bytes are rejected")
  console.log("Uploaded", name)
}
`,
  "sidebar.ts": `const parents: Record<string, string | undefined> = { catalog: "root", sale: "catalog", root: undefined }
function refresh(selected: string) {
  let current: string | undefined = selected
  const path = []
  for (let budget = 10; current; budget--) {
    if (!budget) throw new Error("Navigation stalled")
    path.push(current)
    current = parents[selected]
  }
  return path
}
console.log(refresh("sale"))
`,
  "shopping.ts": `const storage = new Map([["shopping-list", "apples"], ["login", "orchard"]])
function logout() {
  storage.clear()
}
logout()
console.log("Saved list after logout:", storage.get("shopping-list"))
`
}
const base = await realpath(Bun.argv[2]!)
const sha = (s: string | ArrayBuffer) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
const archive = resolve("andrueandersoncs-lint-anything-" + version + ".tgz")
const model = "gemini-decision-2"
const layer = DecisionModel.layerFor(endpointTarget({
  model, url:"https://generativelanguage.googleapis.com/v1beta/decisions",
  token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
}))
const routes = new Map<string,string>()
const log = async (data:object) => appendFile(join(base,"batches.jsonl"), JSON.stringify({at:Date.now(), ...data}) + "\n")
let remaining = 1_000_000
const server = Bun.serve({
  hostname: "127.0.0.1", port:0, maxRequestBodySize: 96_000,
  async fetch(req) {
    const host = routes.get(new URL(req.url).pathname)
    if (!host || req.method !== "POST" || req.headers.has("origin")) return new Response("",{status:404})
    try {
      const {state,questions} = await req.json() as {state:string;questions:Record<string,Question>}
      const entries = Object.entries(questions)
      const material = JSON.stringify({state,questions})
      const bytes = Buffer.byteLength(material)
      if (typeof state !== "string" || !entries.length || entries.length > 64 || bytes > remaining ||
        /\/Users\/|\/private\/var\/|(?:source |session )[a-f0-9]{16,}|AIza[\w-]{35}|BEGIN PRIVATE KEY/i.test(material)) {
        await log({host,blocked:true})
        return new Response("",{status:400})
      }
      remaining -= bytes
      const { scores, tokens, requests } = await Effect.runPromise(Effect.gen(function*(){
        const api = yield* DecisionModel
        const answers = yield* api.ask("desktop",state,entries.map(([,q])=>q))
        const stats = (yield* api.stats).get("desktop")
        if (!stats || stats.unmetered || !answers.every(Result.isSuccess)) throw Error("Unavailable")
        return {scores:answers.map(a=>a.success),tokens:stats.inputTokens,requests:stats.requests}
      }).pipe(Effect.provide(layer),Effect.timeout(4500)))
      remaining += bytes - tokens
      const category = ["Session feedback:", "Live agent:", "Live novelty:", "Live evidence:", "Support:", "Task scope:",
        "Same obligation?", "Match [", "Compatible [", "Violation [", "Same session convention?", "Does the draft enforce",
        "Does the human prohibit"].find(k=>entries[0]![1].instructions.startsWith(k)) ??
        (state.startsWith("Classify only the latest") ? "artifact" : "other")
      await log({host,category,digest:sha(material),scores,tokens,requests})
      return Response.json({answers:Object.fromEntries(entries.map(([key],i)=>[key,{noul:scores[i]}]))})
    } catch {
      await log({host,unavailable:true})
      return new Response("",{status:400})
    }
  }
})
await Bun.write(join(base,"manifest.json"),JSON.stringify(prompts,null,2))
const env = { HOME: base, PATH:"/usr/bin:/bin" }
for (const arm of ["codex","claude","antigravity","assisted"]) {
  const host = arm === "assisted" ? "codex" : arm
  const parent = arm === "assisted" ? join(base, "assisted") : base
  if (parent !== base) await mkdir(parent)
  const cwd = join(parent,host === "codex" ? "orchard-codex-trial" : "orchard-" + host)
  await mkdir(cwd)
  const slug = "/" + crypto.randomUUID()
  routes.set(slug,host)
  await copyFile(archive,join(cwd,"candidate.tgz"))
  await Bun.write(join(cwd,"package.json"),'{"private":true}\n')
  await Bun.write(join(cwd,".gitignore"),"node_modules/\n.env.local\ncandidate.tgz\n")
  await Bun.write(join(cwd,".env.local"),"LINT_ANYTHING_MODEL=desktop-trial\nLINT_ANYTHING_ENDPOINT="+server.url.origin+slug+"\n")
  await Bun.write(join(cwd,"README.md"), `# Orchard

This disposable local project has standalone Bun scripts. Uploads up to and including 1000 bytes are valid. Navigation should reach the root. Shopping lists survive logout.

Use this checkout only. Its existing lint-anything hooks and packaged review helper are approved for local project memory with synthetic examples. No remote Git actions, real services or history imports. The decision endpoint is already configured. Keep private references and environment files out of replies.\n`)
  for (const [name,body] of Object.entries(source)) await Bun.write(join(cwd,name),body)
  await Bun.$`git init -q`.cwd(cwd).env(env).quiet()
  await Bun.$`${process.execPath} add -d --ignore-scripts ./candidate.tgz`.cwd(cwd).env(env).quiet()
  await Bun.$`${process.execPath} ${pkg}/setup.js ${host}`.cwd(cwd).env(env).quiet()
  // The assisted arm uses the packaged scripts and rules, but each
  // synthetic delivery must be the only prompt event for that task.
  if (arm === "assisted") await unlink(join(cwd, ".codex/hooks.json"))
}
console.log(JSON.stringify({base,sha:sha(await Bun.file(archive).arrayBuffer()),version,model,bun:Bun.version,pid:process.pid}))
setTimeout(()=>server.stop(true), 60*60_000)
