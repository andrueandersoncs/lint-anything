// Run from any checkout, including uncommitted edits. Build products, the
// CLI comparison's generated ledger and installed hook fixtures stay isolated.
import { outstanding } from "./work.ts"
import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

process.chdir(resolve(import.meta.dir, "../../.."))
await outstanding()
const dirty = (await Bun.$`git status --porcelain`.quiet()).text().length > 0
const ref = Bun.argv[2] ?? (dirty ? "HEAD" : "HEAD^")
const base = (await Bun.$`git rev-parse --verify --end-of-options ${ref + "^{commit}"}`.quiet()).text().trim()
const root = await mkdtemp(join(tmpdir(), "session-local-"))

async function run(...args: string[]) {
  console.log("Running", "bun", ...args)
  const child = Bun.spawn([process.execPath, "--no-env-file", ...args], {
    cwd: root, stdout: "inherit", stderr: "inherit"
  })
  if (await child.exited !== 0) throw Error("Failed local check " + args.join(" "))
}

try {
  // Both comparison drivers use git archive. Share local history without
  // registering a worktree or copying ignored settings and credentials.
  await Bun.$`git clone --quiet --shared --no-checkout . ${root}`
  const paths = (await Bun.$`git ls-files --cached --others --exclude-standard -z`.quiet())
    .text().split("\0").filter(path => path && existsSync(path))
  const list = Buffer.from(paths.join("\0") + "\0")
  await Bun.$`tar -cf - --no-recursion --null -T - < ${list} | tar -xf - -C ${root}`
  await run("install", "--frozen-lockfile")
  await run("x", "tsc", "--noEmit")
  await run("run", "build")
  await run("pm", "pack", "--ignore-scripts", "--quiet")

  // Verify the actual migrated graph and package before replaying studies
  // whose recorded requests name the previous Markdown and its peers.
  const current = [
    ["append-order"], ["append-stability"], ["batch-position"], ["graph-leaves"],
    ["latest-event"], ["authoring-tree/recursive/path-replay"], ["graph-identity"], ["discovery/scenario-contract"],
    ["experience/scenario-incremental"], ["experience/scenario-check","--strict"],
    ["discovery/reuse","--shorter"],
    ["discovery/nomination"],
    ["experience/verdict-contract"], ["experience/follow-through"], ["entry-cache"], ["experience/question-labels"],
    ["experience/question-isolation"], ["experience/graph-batches"], ["experience/graph-batches","--facts"],
    ["experience/graph-batches","--facts","--framing"], ["experience/question-controls","--wording"],
    ["incremental-hooks-limits", "production"],
    ["live-flow"], ["learning-continuation"],
    ["discovery-flow"],
    ["learning"], ["learning-paths"],
    ["graph-accuracy", ".lint-anything/cache/learning-review", "--strict"],
    ["history-context"],
    ["annotation-learning"],
    ["evidence/installed"],
    ["relationships/baseline","offline"],
    ["relationships/comparison","offline","clarify"],
    ["relationships/comparison","offline","blind","clarify"],
    ["relationships/comparison","offline","fresh","clarify"],
    ["regression/retirement"], ["hosts"], ["pattern-paths"], ["pattern-review"], ["graph-repair"],
    ["consent-repair"], ["maintenance"], ["project-practices"], ["experience/verdict-isolation"],
    ["experience/peer-transfer","--strict"], ["experience/transfer-guard"], ["experience/transfer-paths"],
    ["pattern-wording"], ["pattern-quality"], ["pattern-delivery"], ["authoring-tree/release/entry"],
    ["experience/slices"], ["experience/detection"], ["experience/verification"], ["experience/review-cache"],
    ["experience/review-cache","--recorded"], ["experience/draft"], ["experience/loop"], ["experience/automatic/report"], ["experience/automatic/report","--stock"],
    ["experience/automatic/report","--preview"],
    ["experience/report"], ["experience/hooks/report"], ["experience/hooks/cache"], ["experience/hooks/paths"],
    ["regression/compare", base],
    ["regression/properties"],
    ["regression/delivery"],
    ["regression/turns"],
    ["regression/bound"],
    ["authoring-tree/recursive/compatibility-flow"],
    ["regression/worktrees"],
    ["regression/package-worktrees"],
    ["regression/history-boundary"],
    ["regression/claude-agents"],
    ["regression/antigravity-agents"],
    ["hooks"],
    ["codex-annotations"],
    ["cli"],
    ["trace-intents"],
    ["trace-replay"], ["trace-prompt-cache"],
    ["context-cost-verdict"], ["context-cost-verdict","--precise"],
    ["context-cost-hooks"], ["context-cost-hooks","--project"],
    ["trace-experiments"],
    ["contextual"], ["contextual-live"], ["contextual-project"], ["contextual-project","offline","consumer"],
    ["contextual-live","--initial"], ["contextual-live","--revised"], ["contextual-live","--original"], ["contextual-live","--migration"]
  ]
  for (const [file,...args] of current) await run("evals/session/"+file+".ts",...args)
  console.log("Replaying historical panels with their original rule graph and learning questions")
  // The frozen studies use the earlier Gemini keys, package builder and
  // request fixtures. Never transfer their scores to the current encoder.
  const priorKeys = "63a40099d134edc820ece954a3c5fce3b259ee27"
  await Bun.$`git archive ${priorKeys} package.json src/decision-model.ts evals/session/regression/run.ts | tar -xf - -C ${root}`
  await rm(join(root,".lint-anything/session"), { recursive:true })
  const original = "4b24c0509614e4eb0b65f3270117c579f650db44"
  await Bun.$`git archive ${original} .lint-anything/session | tar -xf - -C ${root}`
  // These recorded scores depend on old question formats and fixtures.
  // Recreate their parser, graph and requests together only in this copy.
  const studiesRoot = "evals/session/authoring-tree"
  const fixtures = ["progressive/rules","release/rules"].map(group=>studiesRoot+"/"+group)
  for (const path of fixtures) await rm(join(root,path), { recursive:true, force:true })
  // Preserve the checked-out score ledgers. Missing evidence must still fail.
  const drivers = ["progressive/first/graph","progressive/next/graph","progressive/refine",
    "recursive/evidence","recursive/path-replay"].map(file=>studiesRoot+"/"+file+".ts")
  // The delivery and conversion recordings used the original turn window.
  drivers.push("evals/session/regression/delivery-gemini.ts", "evals/session/conversion/findings/verify.ts")
  await Bun.$`git archive 8cd8f66 evals/session/hosts-project.ts session timeline learning .lint-anything/learning setup.js evals/session/regression/journeys.ts ${fixtures} ${drivers} | tar -xf - -C ${root}`
  // The dispute fixture verifies every reserved example, including a third
  // case. Pair it with the review helper that accepts the complete set.
  await Bun.$`git archive ${priorKeys} learning/review.ts | tar -xf - -C ${root}`
  // Keep the package manifest and the historical graph in sync. This
  // panel predates both the recovery instruction and its example traces.
  const manifest = Bun.file(join(root,"package.json"))
  const historical = await manifest.json()
  const { files: originalFiles } = JSON.parse((await Bun.$`git show ${original + ":package.json"}`.quiet()).text())
  historical.files = [...historical.files.filter((path:string)=>!path.startsWith(".lint-anything/")),
    ...originalFiles.filter((path:string)=>path.startsWith(".lint-anything/"))]
  await Bun.write(manifest, JSON.stringify(historical))
  // These historical conversions recorded the pre-pattern review protocol.
  // Restore the original examples and authoring code only for these panels.
  await Bun.$`git archive 8f47008 session/conversion.ts session/replay.ts session/review-session.ts session/maintenance.ts .lint-anything/examples/session | tar -xf - -C ${root}`
  // Historical annotation panels predate the field-level persistence
  // question and used the older wording when checking quoted endorsements.
  await Bun.$`git archive c808df4 session/discovery.ts session/live-practices.ts | tar -xf - -C ${root}`
  // Component studies recorded sentence probes. Reproduce them only in
  // their original prompt workflow, after exercising agent nominations.
  // Historical imports also need the source checks used by that recorder.
  await Bun.$`git archive 124fd95dd84d18faf1e51f7345cef4a304acb130 session/learning.ts learning/prompt.ts session/history.ts session/corroborate.ts | tar -xf - -C ${root}`
  // Recorded answers identify the exact questions, including their criteria.
  // The archived compatibility questions included the v2 cache key and
  // the recorded hooks selected up to 4,000 characters of guidance.
  // Reproduce those exact inputs only for the frozen studies.
  await Bun.$`git archive c340dbbfc60785e1ea3cf8748dd4be725838bf8e session/learning-rules.md session/compatibility.ts session/guidance.ts | tar -xf - -C ${root}`
  await run("run", "build")
  await run("pm", "pack", "--ignore-scripts", "--quiet")
  const desktop = "authoring-tree/passages/mixed/detector/recovery/desktop"
  const deadline = "authoring-tree/passages/mixed/deadline"
  const installed = [
    ["authoring-tree/evaluation/installed"],
    ["authoring-tree/passages/installed"],
    [desktop,"offline","narrow"],
    [desktop,"offline","precision"],
    [desktop],
    ["authoring-tree/skill-use/installed"],
  ]
  const checks = [
    [deadline], ...installed,
    ["disputes/run"],
    ["disputes/loop"],
    ["disputes/reminders"],
    ["disputes/explore"],
    ["impact"],
    ["regression/practices"],
    ["regression/practice-peers"],
    ["regression/practice-installed"],
    ["regression/self-host"],
    ["regression/self-host","offline","consumer"],
    ["conversion/retirement/native"],
    ["conversion/retirement/installed"],
    ["conversion/retirement/loaded"],
    ["authoring-tree/full/archive"],
    ["discovery/components"],
    ["history-worktrees"],
    ["codex-history-live"],
    ["release/verify"],
    ["regression/delivery-gemini"],
    ["regression/scopes"],
    ["regression/scope-peers"],
    ["regression/run"],
    ["regression/collection"],
    ["guides/run"],
    ["conversion/extract"],
    ["conversion/contrast"],
    ["conversion/run"],
    ["conversion/native"],
    ["conversion/commands/verify"],
    ["conversion/commands/peers"],
    ["conversion/commands/learning"],
    ["conversion/commands/fresh"],
    ["conversion/commands/installed"],
    ["conversion/commands/confirmation"],
    ["conversion/commands/native"],
    ["conversion/findings/verify"],
    ["conversion/findings/peers"],
    ["conversion/findings/continuity"],
    ["conversion/findings/installed"],
    ["conversion/findings/confirmation"],
    ["conversion/findings/native"],
    ["conversion/lookup/study"],
    ["conversion/lookup/verify"],
    ["conversion/lookup/peers"],
    ["conversion/lookup/continuity"],
    ["conversion/lookup/confirmation"],
    ["conversion/lookup/native"],
    ["conversion/lookup/execution"],
    ["conversion/diagnosis/study"],
    ["conversion/diagnosis/verify"],
    ["conversion/diagnosis/peers"],
    ["conversion/diagnosis/continuity"],
    ["conversion/diagnosis/exit"],
    ["conversion/diagnosis/confirmation"],
    ["conversion/diagnosis/native"],
    ["guides/migration/verify"],
    ["guides/migration/novelty"],
    ["guides/migration/compare"],
    ["guides/migration/code"],
    ["guides/migration/native"],
    ["guides/migration/plans"],
    ["authoring-tree/evaluation/run"],
    ["authoring-tree/evaluation/native"],
    ["authoring-tree/progressive/next/native-diagnosis", "offline", "ids"],
    ["authoring-tree/progressive/native", "offline", "confirm"],
    ["discovery/run"],
    ["authoring-tree/passages/run"],
    ["authoring-tree/passages/invitations"],
    ["authoring-tree/passages/mixed/run"],
    ["authoring-tree/passages/mixed/direct/contrasts"],
    ["authoring-tree/passages/mixed/direct/regression"],
    ["authoring-tree/passages/mixed/direct/confirmation/regression"],
    ["authoring-tree/passages/mixed/extract"],
    ["authoring-tree/passages/mixed/detector/files"],
    ["authoring-tree/passages/mixed/detector/installed"],
    ["authoring-tree/passages/mixed/detector/qualify"],
    ["authoring-tree/passages/mixed/detector/recovery/stage"],
    ["authoring-tree/passages/mixed/detector/recovery/precision/package"],
    ["authoring-tree/passages/mixed/extract","offline","narrow"],
    ["authoring-tree/passages/mixed/detector/timing","offline","narrow"],
    ["authoring-tree/passages/mixed/latency","offline","probe"],
    ["authoring-tree/passages/mixed/detector/recovery/precision/regression","offline","narrow"],
    ["authoring-tree/passages/mixed/detector/recovery/precision/comparison","offline","narrow"],
    ["authoring-tree/passages/mixed/detector/timing","offline","precision"],
    ["authoring-tree/passages/mixed/latency","offline","precision"],
    ["authoring-tree/passages/mixed/detector/recovery/precision/regression"],
    ["authoring-tree/passages/mixed/extract","offline","precision"],
    ["authoring-tree/passages/mixed/detector/recovery/defaults"],
    ["authoring-tree/passages/mixed/detector/recovery/recheck/regression"],
    ["authoring-tree/passages/mixed/detector/timing","offline","recheck"],
    ["authoring-tree/passages/mixed/detector/recovery/corrections"],
    ["authoring-tree/passages/mixed/detector/recovery/regression","offline","recheck"],
    ["authoring-tree/passages/mixed/extract","offline","recovery"],
    ["authoring-tree/passages/mixed/detector/timing","offline","recovery"],
    ["authoring-tree/passages/mixed/latency","offline","recovery"],
    ["authoring-tree/passages/mixed/latency"],
    ["authoring-tree/passages/mixed/latency","offline","approvals"],
    ["authoring-tree/passages/mixed/latency","offline","direct"],
    ["authoring-tree/passages/mixed/latency","offline","diagnose"],
    ["authoring-tree/passages/mixed/latency","offline","interrupted"],
    ["live-practice-transfer", "replay"],
  ]
  for (const [file, ...args] of checks) await run("evals/session/" + file + ".ts", ...args)
  // Reproduce the full record of rejected proposals. Keep every mismatch
  // fatal. An unchanged failed experiment grants no release approval.
  const studies = [
    "annotations/run",
    "passages/mixed/qualification",
    "passages/mixed/direct/qualify",
    "passages/mixed/direct/confirmation/qualify",
    "evaluation/repair/paired",
    "evaluation/repair/balance",
    "evaluation/repair/scope",
    "progressive/first/run",
    "progressive/first/transfer",
    "progressive/next/run",
    "passages/mixed/detector/recovery/precision/validation/independent",
    "passages/mixed/detector/recovery/precision/independent",
    "passages/mixed/detector/recovery/precision/comparison",
    "passages/mixed/detector/recovery/independent",
    "passages/mixed/detector/recovery/recheck/independent",
    "passages/mixed/detector/timing"
  ]
  for (const study of studies) await run("evals/session/authoring-tree/" + study + ".ts", "reproduce")
  await run("evals/session/authoring-tree/passages/mixed/latency.ts","reproduce","confirmation")
  await run("evals/session/authoring-tree/passages/mixed/latency.ts","reproduce","recheck")
  await run("evals/session/authoring-tree/passages/mixed/latency.ts","reproduce","narrow")
  await run("evals/session/authoring-tree/passages/mixed/detector/recovery/precision/comparison.ts","reproduce","validation")
  console.log("Reproduced", studies.length+4, "experimental studies. Eligibility is reported separately.")
  // Keep the paired learning, usage and latency results together.
  // These studies identify their own frozen references.
  const reports = ["discovery/regression","discovery/timing","regression/cache"]
  for (const file of reports) await run("evals/session/" + file + ".ts")

  // Rebuild only in the disposable copy. The same installed studies must
  // also reproduce the original requests without the convention check.
  const early = [[deadline,"historical"], ...installed]
  console.log("Replaying installed hooks with the original learning logic from", original)
  await Bun.$`git archive ${original} session/learning.ts session/learning-rules.md session/compatibility.ts | tar -xf - -C ${root}`
  await run("run", "build")
  await run("pm", "pack", "--ignore-scripts", "--quiet")
  for (const [file,...args] of early) await run("evals/session/" + file + ".ts",...args)
  if ((await outstanding()).length) throw Error("Open delivery or cleanup items in WORK.md")
  console.log("Passed", current.length+checks.length+reports.length+early.length, "local checks. Engine comparison against", base)
} finally {
  await rm(root, {recursive:true, force:true})
}
