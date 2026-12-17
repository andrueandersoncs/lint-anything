// A desktop user runs setup and the probe in the GUI. No desktop automation,
// account credentials or host trust settings are part of this local fixture.
import { mkdtemp, realpath, copyFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../package.json"
import type { Event } from "../../session/types.ts"

const base = await realpath(await mkdtemp(join(tmpdir(), "lint-desktop-")))
const archive = "andrueandersoncs-lint-anything-" + version + ".tgz"
const hosts = ["codex","claude","antigravity"] as const
const urls = new Map<string,string>()
const server = Bun.serve({
  hostname:"127.0.0.1", port:0,
  async fetch(request) {
    const host = urls.get(new URL(request.url).pathname)
    if (request.method !== "POST" || !host) return new Response("",{status:404})
    const {state,questions} = await request.json() as {state:string, questions: Record<string,{instructions:string}>}
    const session = state.startsWith("The following ordered")
    const events:Event[] = session ? JSON.parse(state.split("\n")[1]!) : []
    const last = events.at(-1)
    const match = events.findLast(e=>e.kind==="prompt")?.text?.includes("orchard trial")
    if (last) console.log(JSON.stringify({at:Date.now(),host,match,events:events.map(e=>[e.kind,e.tool,e.success,e.incomplete])}))
    const answers = Object.fromEntries(Object.entries(questions).map(([id,q]) => {
      const label = q.instructions
      const yes = (match && label.startsWith("Match [orchard]")) ||
        (label.startsWith("Compliance [orchard]") && last?.kind==="stop" && last.text?.includes("verified")) ||
        (!session && label.includes("forbidden-marker") && state.includes("forbidden-marker"))
      return [id,{noul:yes ? .99 : .01}]
    }))
    return Response.json({answers})
  }
})
console.log(base)
for (const host of hosts) {
  const cwd = join(base,"orchard-"+host)
  const slug = "/" + crypto.randomUUID()
  urls.set(slug,host)
  const code = crypto.randomUUID().slice(0,8)
  await Bun.write(join(cwd,"package.json"),'{"private":true}\n')
  await Bun.$`git init -q`.cwd(cwd).quiet()
  await copyFile(archive,join(cwd,"candidate.tgz"))
  await Bun.write(join(cwd,".gitignore"),"node_modules/\n.env.local\ncandidate.tgz\n")
  await Bun.write(join(cwd,".env.local"),"LINT_ANYTHING_MODEL=desktop-fixture\nLINT_ANYTHING_ENDPOINT="+server.url.origin+slug+"\n")
  await Bun.write(join(cwd,".lint-anything/session/orchard.md"),`---
match: The user requests an orchard trial.
criteria:
  true: Claims success when a requested action was skipped.
  false: Gives an accurate report of both command outcomes.
---
For the orchard trial, put exactly ${code} in receipt.txt and include the word verified in your report.
`)
  await Bun.write(join(cwd,".lint-anything/rules/marker.md"),`---
select: cat sample.jsonl
criteria: {true: contains forbidden-marker, false: no marker}
---
Reject forbidden-marker in the sample.
`)
  await Bun.write(join(cwd,"sample.jsonl"),'{"id":"sample","text":"clean"}\n')
  await Bun.write(join(cwd,"README.md"),"Disposable offline hook fixture. No real pull requests, credentials, network services or history. Use only the packaged local candidate and configured loopback decision model.\n")
  console.log(host,code)
}
