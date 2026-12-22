import {invocation} from "./invocation.ts"
// Read only the current Codex thread in this checkout. No model calls.
// Keep the raw trace, prompts, tool inputs and identities out of the report.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hash } from "../../../session/rules.ts"
import { developmentRun, installedCommands, legacySkill, packageRoot, registrations, scripts } from "../../../timeline/hook-settings.ts"
import { codexHooks } from "../codex-hooks.ts"
import { cacheReport } from "../../../timeline/trace-cache.ts"
import { installedHooks } from "../../../timeline/trace-health.ts"
import { readTraces, recording } from "../../../timeline/trace-store.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"

const issues:string[]=await (await import("./work.ts")).outstanding()
{
  const hooks = installedHooks().find(h=>h.host==="codex")!.hooks
  const available=hooks.filter(h=>h.available).length
  if(available!==hooks.length) issues.push("Missing or changed Codex hook registration")
  if (hooks.every(h=>h.development)) {
    console.log({available,source:"checkout",capturing:!!recording()})
  } else await checkPackage(available)
  // Linked checkouts can report the primary checkout's source path. Use
  // the actual command and event that Codex loaded for this directory.
  try {
    const loaded = await codexHooks("codex",process.cwd(),process.env)
    const statuses = registrations("codex").map(([name,script],index)=>{
      const expected = hooks[index]?.development ? new Set([developmentRun("codex",script)]) : installedCommands("codex",script)
      const own = loaded.filter(h => h.eventName === name[0]!.toLowerCase()+name.slice(1) &&
        h.command && expected.has(h.command))
      const hook = own[0]
      return !hook ? "missing" : own.length > 1 ? "duplicate" : !hook.enabled ? "disabled" : hook.trustStatus
    })
    console.log({codexHooks:Object.fromEntries([...new Set(statuses)].map(s=>[s,statuses.filter(x=>x===s).length]))})
    if (statuses.some(s=>s!=="trusted" && s!=="managed"))
      issues.push("Review the project hooks in Settings → Hooks in the desktop app or /hooks in the Codex CLI. Each event needs one enabled, trusted command.")
  } catch {
    issues.push("Unable to verify hook trust with the Codex CLI")
  }
}

async function checkPackage(available:number) {
  const root = await mkdtemp(join(tmpdir(),"lint-dev-"))
  try {
    // Build the working sources, including uncommitted edits. Comparing the
    // package version or an old ignored build against itself misses local drift.
    await Bun.$`bun --no-env-file build learning/prompt.ts learning/check.ts learning/confirm.ts learning/candidates.ts learning/review.ts session/tool.ts session/review-session.ts session/history.ts session/guide.ts --entry-naming '[name].[ext]' --target=bun --minify --outdir ${root}`.quiet()
    const stale:string[]=[]
    for(const script of ["prompt","check","stop","confirm","candidates","review","tool","review-session","history","guide"]) {
      const built=Bun.file(script==="stop" ? "session/stop.js" : join(root,script+".js"))
      const installed=Bun.file(join(scripts,script+".js"))
      if(!await installed.exists() || !Bun.deepEquals(await built.bytes(),await installed.bytes())) stale.push(script)
    }
    await Bun.$`bun --no-env-file build timeline/trace-replay.ts --target=bun --minify --outfile ${root}/trace-replay.js`.quiet()
    const viewer = packageRoot
    for (const path of [join(legacySkill,"SKILL.md"),".agents/skills/lint-anything/SKILL.md"])
      if(await Bun.file(path).exists())issues.push("Retired skill installed "+path)
    const {files}=await import("../../../package.json")
    for (const path of files.filter(name=>name.startsWith(".lint-anything/")).concat("setup.js")) {
      const installed=Bun.file(join(viewer,path))
      if (!await installed.exists() || !Bun.deepEquals(await Bun.file(path).bytes(),await installed.bytes())) stale.push(path)
    }
    for (const path of ["dist/trace-replay.js", ...new Bun.Glob("timeline/*.{ts,js,css,html}").scanSync(".")]) {
      const built=Bun.file(path==="dist/trace-replay.js" ? join(root,"trace-replay.js") : path)
      const installed=Bun.file(join(viewer,path))
      if (!await installed.exists() || !Bun.deepEquals(await built.bytes(),await installed.bytes())) stale.push(path)
    }
    console.log({available,stale,capturing:!!recording()})
    if(stale.length) issues.push("Installed hooks or dashboard differ from the working sources")
  } finally {await rm(root,{recursive:true,force:true})}
}

function openRequests(e:TraceEvent, current?:string) {
  const pending=new Set<string>()
  for(const event of e.prefix??[]) {
    if(!event.call || event.denied || event.call===current) continue
    if(event.kind==="request") pending.add(event.call)
    if(event.kind==="result") pending.delete(event.call)
  }
  return pending
}

// Reuse the trace meter, including model-specific prices and retry handling.
// Show reported tokens even when a complete dollar estimate is unavailable.
function usage(scope:string, events:TraceEvent[]) {
  const measured=events.every(e=>!e.unmetered && e.cost!=null && Number.isFinite(e.cost))
  return {
    scope, events:events.length,
    "model requests":events.reduce((n,e)=>n+e.requests,0),
    checks:events.reduce((n,e)=>n+e.questions,0),
    "reported tokens":events.reduce((n,e)=>n+e.tokens,0),
    "est. input USD":measured ? events.reduce((n,e)=>n+e.cost!,0).toFixed(7) : "unavailable",
    incomplete:events.filter(e=>e.incomplete).length
  }
}

const thread=process.env.CODEX_THREAD_ID
if (!thread || !recording()) issues.push("No live thread or trace capture")
else {
  const events=readTraces(hash("codex:"+thread))
  const prompts=events.filter(e=>e.kind==="prompt")
  const previous=events.findLast(e=>e.kind==="stop")
  const last=events.at(-1)
  const current=process.env.CODEX_TOOL_CALL_ID
  const prompt=prompts.at(-1)
  if(events.length) {
    const labels:Record<string,string>={request:"before tool",result:"after tool",stop:"final check",start:"session start"}
    const c = cacheReport(events)
    console.log("Cache effectiveness · retained thread events", {
      scored:c.asked, reused:c.reused, linkedToOriginal:c.linked,
      estimatedRequestsAvoided:c.avoided, estimatedTokensSaved:c.tokens,
      estimatedInputUSDSaved:c.cost.toFixed(7), unpricedRequests:c.unpriced,
      partial:c.reused!==c.linked || c.unpriced>0,
      compatibilityReviews:c.reviews, reusedReviews:c.reviewHits,
      repeatedMatchesWithIncompleteEvidence:c.incompleteMatches.length,
      projectCacheHits:c.cached, duplicateChecksCombined:c.duplicates, repeatedRequests:c.repeats.length
    })
    console.log("Decision model usage · retained thread events only")
    console.table([
      ...Array.from(new Set(events.map(e=>e.kind)),kind=>usage(labels[kind]??kind,events.filter(e=>e.kind===kind))),
      usage("total",events)
    ])
  }
  console.log({events:events.length,prompts:prompts.length,
    disclosures:events.reduce((n,e)=>n+e.sent.length,0),
    invitations:prompts.reduce((n,e)=>n+(e.offers??0),0),
    interventions:events.reduce((n,e)=>n+(e.interventions?.length??0),0),
    verifiedCorrections:events.reduce((n,e)=>n+(e.corrections?.length??0),0),
    incompleteStops:events.filter(e=>e.kind==="stop" && e.incomplete).length,
    previousStop:previous?{incomplete:!!previous.incomplete,open:openRequests(previous).size,
      inconclusive:previous.decisions?.filter(d=>d.verdict==="inconclusive").length}:"unobserved"})
  if(previous?.incomplete || previous?.skipped || previous?.modelErrors?.length)
    issues.push("Inspect the previous final check")
  const verified=invocation(events,current)
  console.log({verified})
  if(verified==="unverified" || !last || !current) issues.push("Cannot verify the live invocation")
  else if(!prompt) {
    // The retained prefix records the request but omits its original decisions.
    console.log({openBeforeAudit:openRequests(last,hash(current)).size})
    issues.push("Live tool hook verified. No retained prompt decision to verify guidance or learning.")
  } else {
    const since=events.slice(events.indexOf(prompt))
    const pending=openRequests(last,hash(current))
    const errors=since.filter(e=>e.modelErrors?.length || e.skipped || e.incomplete)
    const signals=since.filter(e=>e.kind==="result").flatMap(e=>e.event?.signals??[])
    if(signals.some(s=>s==="agent-started" || s==="agent-interacted"))
      console.log("Observed agent activity only", {
        started:signals.filter(s=>s==="agent-started").length,
        interacted:signals.filter(s=>s==="agent-interacted").length
      })
    console.table([usage("latest prompt",[prompt]),usage("turn so far",since)])
    console.log({
      guidanceSent:since.some(e=>e.guidance>0),openBeforeAudit:pending.size,eventsToReview:errors.length})
    // Each trace includes the previous events. Count missing outcomes once
    // in the current prefix, independently of the number of affected traces.
    if (errors.length) {
      const unknown=last.prefix?.filter(e=>e.kind==="result" && e.success===undefined)
      console.log({
        modelErrors:since.reduce((n,e)=>n+(e.modelErrors?.length??0),0),
        skippedEvents:since.filter(e=>e.skipped).length,
        unknownOutcomesInCurrentPrefix:unknown?.length??"unavailable",
        shellOutcomesUnknown:unknown?.filter(e=>e.tool==="Bash").length??"unavailable"
      })
    }
    if(!prompt.requests || errors.length) issues.push("Inspect this turn's decisions and evidence")
    if(pending.size) {
      // The host can reject an invocation after PreToolUse without ever
      // creating a process to collect. The trace alone cannot tell which.
      const times=since.filter(e=>e.kind==="request" && e.event?.call && pending.has(e.event.call))
        .map(e=>new Date(e.at).toISOString())
      console.log({unpairedRequestTimes:times})
      issues.push("Missing result hooks. Collect any finished jobs and check for host rejections before execution.")
    }
  }
}
if(issues.length) {
  for(const issue of issues) console.error(issue)
  process.exitCode=1
}
