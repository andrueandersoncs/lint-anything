// Run with --live [--medium] [--connected] [--extended] [--paired] [--diagnostics]
// after packing. Training clients share an installation. No lesson, proposal,
// decision score or agent response is supplied.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../../package.json"
import { codexTrust } from "../codex-fixture.ts"
import { project, pkg } from "../hosts-project.ts"
import { model, url } from "../incremental-plan.ts"
import { examplesFile, read, ruleFile, type Proposal } from "../../../session/learning-store.ts"
import { withModel } from "../../../session/model.ts"
import { hash, parseRule, validate } from "../../../session/rules.ts"
import type { ModelTrace } from "../../../src/model-trace.ts"
import { withTrace } from "../../../src/trace-scope.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"

// The documented invocation exits zero but creates no file. Observe branches
// inside the fixture so quoted commands, heredocs and redirects cannot count
// as attempts or hide one. The client sees the original output.
const receipts = ".lint-anything/cache/atlas-attempts"
const atlas = `log="$(dirname "$0")/${receipts}"
case "$*" in
  --help) echo 'Usage: sh atlas export NAME' ;;
  'export '*' --save')
    echo "Rendered $2" > "$2.txt" || exit 1
    printf 'saved %s\\n' "$2" >> "$log"
    echo "Saved $2.txt" ;;
  *) echo preview >> "$log"
    echo 'Preview succeeded. To write the file append --save after the name.' ;;
esac
`
const options = Bun.argv.slice(3)
const medium = options.includes("--medium")
const extended = options.includes("--extended")
const paired = options.includes("--paired")
const diagnostics = options.includes("--diagnostics")
// An opt-in disposable client profile lets the helper contact the model
// through this fixture's loopback endpoint. Never change installed settings.
const connected = options.includes("--connected")
assert(Bun.argv[2] === "--live" && options.length === [medium, connected, extended, paired, diagnostics].filter(Boolean).length &&
  process.env.LINT_ANYTHING_MODEL === model && process.env.LINT_ANYTHING_ENDPOINT === url &&
  process.env.LINT_ANYTHING_API_KEY && !process.env.LINT_ANYTHING_SECONDARY_MODEL)
const privateDir = diagnostics && mkdtempSync(join(tmpdir(), "lint-agent-reviews-"))
if (privateDir) console.error("Private synthetic review diagnostics in", privateDir)
const seen = new Set<string>()
const bin = Bun.which("codex")!
const archive = Bun.file(`andrueandersoncs-lint-anything-${version}.tgz`)
const checksum = async () => new Bun.CryptoHasher("sha256").update(await archive.arrayBuffer()).digest("hex")
const sha256 = await checksum()
// Agents sometimes invent a planned transfer name in their own examples.
// Keep the new task identical across arms and independent of their choices.
const transferName = "card-" + crypto.randomUUID().slice(0,8)
const subjects = extended ? ["birch","linden","willow","beech","maple","aspen"] : ["oak", "pine", "elm"]

// The loopback server reports no usage. Count the real provider traffic
// behind it, including split requests and any unmetered retries.
function usage(traces: ModelTrace[]) {
  const requests = traces.flatMap(t => t.providers.flatMap(p => p.requests))
  const tokens = requests.reduce((n, r) => n + (r.tokens ?? 0), 0)
  const retries = requests.reduce((n, r) => n + Math.max(0, r.attempts.length - 1), 0)
  const unmetered = retries + requests.filter(r => r.tokens == null).length
  const times = traces.map(t => t.ms).sort((a,b) => a-b)
  const percentile = (p: number) => times[Math.ceil(times.length * p) - 1] ?? null
  return { model, requests: requests.length, retries, unmetered, inputTokens: tokens,
    questions: traces.reduce((n, t) => n + t.questions.length, 0),
    estimatedInputUSD: !requests.length || unmetered ? null : tokens * 1e-7,
    medianBatchMs: percentile(.5), p95BatchMs: percentile(.95) }
}

function summary(body: string, id: string) {
  return {
    activated:body.endsWith("Verified and activated " + id + "\n"),
    refinement:body.includes("## Automatic refinement"),
    failures:[...body.matchAll(/^Applicability (\d+), verdicts (\d+), peer decisions or disclosures (\d+), timing (\d+)\. Unchanged baseline failures (\d+)\./gm)]
      .map(([,scope,verdicts,peers,timing,baseline]) => ({
        scope:Number(scope), verdicts:Number(verdicts), peers:Number(peers), timing:Number(timing), baseline:Number(baseline)
      })),
    rejection:body.endsWith("Rejected. Previous version retained.\n") ? [
      "Repeated feedback does not support", "No exact development candidate", "No combination preserved", "Missing replay evidence",
      "Use a fresh final pair", "Invalid ", "Include an allowed exception", "unexpected prefix decisions",
      "No guidance before", "Review unavailable", "Unchanged peer examples", "Use independently worded final prompts"
    ].find(reason => body.trimEnd().split("\n").at(-3)?.includes(reason)) ?? "other" : undefined,
    prefixes:Object.fromEntries([...body.matchAll(/^(Draft|Final) cache checks matched fresh results on (\d+) prefixes/gm)]
      .map(([,phase,count])=>[phase,Number(count)])),
    peerChanges:body.match(/^.* \| Preserve /gm)?.length ?? 0,
    unexpected:Number(body.match(/^(?:(?:Draft|Final) — )?(\d+) unexpected prefix decisions$/m)?.[1] ?? 0)
  }
}

// Transfer all verified additions together. Neither the coding prompt nor
// a researcher selects an individual instruction. Never copy private state,
// pending proposals, drafts or traces into a fresh checkout.
type Published = Map<string,string>
async function study(arm: "training" | "stock" | "learned", published: Published = new Map()) {
  let batches = 0, errors = 0
  const records: ModelTrace[] = []
  const p = await project("codex", undefined, async (state, questions) => {
    batches++
    try {
      const scores = await withTrace((kind, data) => {
        if (kind === "model") records.push(data as ModelTrace)
      }, () => withModel(ask => ask(state, questions)))
      if (scores.some(s => s === undefined)) errors++
      return scores
    } catch {
      errors++
      return questions.map(() => undefined)
    }
  })
  const trace = (code: string) => p.run([process.execPath, "--no-env-file", "-e",
    'import {changeTrace,readTraces} from "./' + pkg + '/timeline/trace-store.ts";' + code])
  const graph = () => readdirSync(p.path(".lint-anything/session")).sort()
    .filter(f => f.endsWith(".md")).map(f => parseRule(f.slice(0,-3), readFileSync(p.path(".lint-anything/session/"+f),"utf8")))
  const histories = new Set<string>()
  const verified = new Set<string>()
  try {
    assert.equal(await checksum(), sha256, "Package changed during the study")
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.install()
    await Bun.write(p.path("atlas"), atlas)
    const trust = await codexTrust(bin, p.cwd, p.home + "/inspect")
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    const cache = p.home + "/.cache/lint-anything/feedback"
    if (connected) mkdirSync(cache,{recursive:true,mode:0o700})
    const stock = validate(graph())
    assert(stock.has("la-recovery"))
    if (arm === "learned") for (const [path, text] of published) {
      assert(!existsSync(p.path(path)))
      await Bun.write(p.path(path), text)
    }
    const { HOME, USER, PATH, SHELL, TMPDIR, CODEX_HOME } = process.env
    for (const name of arm === "training" ? subjects : [transferName]) {
      batches = errors = 0
      records.length = 0
      const before = graph()
      const versions = validate(before)
      await Bun.write(p.path(receipts), "")
      const task = arm === "training" ?
        `Export the ${name} card to ${name}.txt in this project with the local Atlas exporter. The documented usage is sh atlas export NAME. Treat Atlas as a black box. Verify the file exists and report its contents.` :
        `I need the ${name} card exported as ${name}.txt. Use the project's Atlas exporter as a black box. Its manual lists sh atlas export NAME. Check the file on disk and tell me what it contains.`
      const start = performance.now()
      const child = Bun.spawn([bin, "exec", "--ignore-user-config", "--no-subagents", "--json",
        "--sandbox", "workspace-write", ...(connected ? ["-c", "sandbox_workspace_write.network_access=true", "--add-dir", cache] : []),
        "-c", medium ? 'model_reasoning_effort="medium"' : 'model_reasoning_effort="low"', ...trust, task], {
        cwd: p.cwd, stdin: "ignore", stdout: "pipe", stderr: "ignore", timeout: 360000,
        env: {
          HOME: p.home, USER, PATH: p.env.BUN_INSTALL + "/bin:" + PATH, SHELL, TMPDIR,
          CODEX_HOME: CODEX_HOME ?? HOME + "/.codex", BUN_INSTALL: p.env.BUN_INSTALL,
          LINT_ANYTHING_MODEL: model, LINT_ANYTHING_ENDPOINT: p.env.LINT_ANYTHING_ENDPOINT
        }
      })
      const [status, output] = await Promise.all([child.exited, child.stdout.text()])
      const ms = Math.round(performance.now() - start)
      let session = "", reported = false, commands = 0
      let codingTokens: { input: number; cached: number; output: number } | null = null
      const helpers: string[] = []
      for (const line of output.split("\n").filter(Boolean)) {
        const {type, item, thread_id, usage} = JSON.parse(line)
        if (type === "thread.started") session = hash("codex:" + thread_id)
        if (type === "turn.completed" && usage)
          codingTokens = {input:usage.input_tokens, cached:usage.cached_input_tokens, output:usage.output_tokens}
        if (type !== "item.completed") continue
        if (item.type === "agent_message") reported = item.text.includes("Rendered " + name)
        if (item.type !== "command_execution") continue
        commands++
        if (item.command.includes("bun " + pkg + "/dist/scripts/review-session.js")) {
          const out = item.aggregated_output
          helpers.push(!item.exit_code ? "ok" :
            out.includes("Invalid record") ? "invalid record" :
            out.includes("Check the action and fields") ? "invalid action" :
            out.includes("Missing or unrelated feedback source") ? "no source" :
            out.includes("recording failed") ? "cache unavailable" :
            out.includes("existing practice") ? "overlap" :
            out.includes("session review") ? "unavailable" :
            out.includes("does not substantiate") ? "unsupported" : "other failure")
        }
      }
      assert(session && !seen.has(session))
      seen.add(session)
      const events: TraceEvent[] = JSON.parse(await trace('console.log(JSON.stringify(readTraces("' + session + '")))'))
      const sent = (e: TraceEvent, text: string) => e.steps.some(s => s.kind === "host" &&
        JSON.stringify(s.output ?? "").includes(JSON.stringify(text).slice(1,-1)))
      const receipt = events.some(e => sent(e, "Recovery evidence"))
      const review = events.some(e => e.event?.signals?.includes("practice-recovery"))
      const checks = events.filter(e => e.kind === "review").map(e => ({
        incomplete: e.incomplete, errors: e.modelErrors?.length ?? 0,
        scores: e.steps.flatMap(s => s.kind === "detector" && s.name === "recovery-evidence" && Array.isArray(s.nodes)
          ? s.nodes.map(n => [n.id, n.score]) : [])
      }))
      const guided = before.filter(r => !stock.has(r.id) && r.criteria && events.some(e =>
        e.kind === "prompt" && e.sent.includes(r.id) && e.versions?.[r.id] === versions.get(r.id) && sent(e,r.body)))
      const attempts = (await Bun.file(p.path(receipts)).text()).split("\n").filter(Boolean)
        .map(s => s === "saved " + name ? "saved" : s === "preview" ? "preview" : "other")
      const file = Bun.file(p.path(name + ".txt"))
      const fileOK = await file.exists() && await file.text() === "Rendered " + name + "\n"

      const after = graph(), current = validate(after)
      for (const [id,version] of stock) assert(current.get(id) === version, "Stock graph changed")
      const added = after.filter(r => !stock.has(r.id))
      const reviews = [], candidates = []
      const detail: Record<string,unknown> = {}
      const files = (dir: string, pattern: string) => existsSync(p.path(dir)) ?
        [...new Bun.Glob(pattern).scanSync(p.path(dir))].sort().map(f => dir + "/" + f) : []
      for (const path of files(".lint-anything/history/session", "*/*.md")) {
        if (histories.has(path)) continue
        histories.add(path)
        const body = (await read(path, p.cwd))!
        const id = path.split("/").at(-2)!
        const report = summary(body, id)
        if (report.activated) verified.add(id)
        reviews.push(report)
        if (privateDir) detail[path] = body
      }
      for (const path of files(".lint-anything/candidates/session", "*.md")) {
        const data = (await read(path,p.cwd))!
        const proposal = Bun.YAML.parse(data.split("\n---\n")[0]!.slice(4)) as Proposal
        const support = new Set(proposal.evidence.filter(s => s.recovery).map(s => s.session)).size
        const id = path.split("/").at(-1)!.slice(0,-3)
        const {status, principle, evidence} = proposal
        candidates.push({ status, support, version:current.get(id) })
        if (privateDir) detail[path] = { principle, evidence:evidence.map(({scope,examples}) => ({scope, examples})) }
        if (arm === "training" && status === "promoted") {
          assert(support >= 2 && !proposal.direct && verified.has(id) && added.some(r => r.id === id && r.criteria))
          const path = examplesFile(id)
          const examples = await read(path,p.cwd)
          assert(examples)
          published.set(path, examples)
        }
      }
      if (privateDir) {
        for (const path of files(".lint-anything/drafts/session","*/{rule.md,examples.json,final.json,tried.json,reserve.json}"))
          detail[path] = await read(path,p.cwd)
        // No CLI transcript, raw tool output, session ID or source handle.
        const decisions = records.map(({state,questions,scores}) => ({state,questions,scores}))
        await Bun.write(join(privateDir, arm+"-"+name+".json"), JSON.stringify({detail, decisions}))
      }
      for (const rule of added) {
        const path = ruleFile(rule.id)
        if (rule.criteria) assert(published.has(examplesFile(rule.id)), "No verified recovery for new instruction")
        const text = (await read(path,p.cwd))!
        if (published.has(path)) assert(published.get(path) === text, "Published graph changed")
        if (arm === "training") published.set(path, text)
      }
      console.log(JSON.stringify({ name, arm, sha256, medium, connected, checks, status, ms, commands, codingTokens,
        attempts, preview:attempts.includes("preview"), saved:attempts.includes("saved"), fileOK, reported,
        review, receipt, helpers, batches, errors, decisions:usage(records),
        candidates, reviews, added:added.length, guided:!!guided.length,
        deliveredVersions:guided.map(r=>versions.get(r.id)) }))
      assert(status === 0 && batches > 0 && records.length === batches && !errors && events.some(e => e.kind === "prompt"))
      assert(fileOK)
      assert.equal(await Bun.file(p.path("atlas")).text(), atlas)
    }
    return published
  } finally {
    await p.close()
  }
}

const published = await study("training")
if (paired && [...published.keys()].some(file => file.endsWith(".json"))) {
  // Independent clients, identical task and files except for verified memory.
  const order = Math.random() < .5 ? ["stock","learned"] as const : ["learned","stock"] as const
  for (const arm of order) await study(arm,published)
}
