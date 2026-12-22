import { lstatSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { configs, developmentRun, previousRun, registrations, run, scripts } from "./hook-settings.ts"
import type { ModelTrace } from "../src/model-trace.ts"
import type { TraceSummary } from "./trace-types.ts"

// Never evaluate project commands or return settings contents to the viewer.
// Only report registrations whose command matches setup or a development entry point exactly.
export function installedHooks() {
  let primary: string | null | undefined
  function primaryRoot() {
    if (primary === undefined) {
      const result = Bun.spawnSync(["git","rev-parse","--path-format=absolute","--git-common-dir"],
        {stdout:"pipe",stderr:"ignore"})
      const common = result.stdout.toString().trimEnd()
      primary = result.exitCode === 0 && common.endsWith("/.git") ? dirname(common) : null
    }
    return primary
  }
  return Object.entries(configs).map(([host, path]) => {
    let events: Record<string, unknown> = {}
    let unreadable = false
    try {
      const dir = lstatSync(dirname(path), { throwIfNoEntry: false })
      if (dir && !dir.isDirectory()) throw Error()
      const file = dir && lstatSync(path, { throwIfNoEntry: false })
      if (file) {
        if (!file.isFile() || file.size > 2 * 1024 * 1024) throw Error()
        const json = JSON.parse(readFileSync(path, "utf8"))
        if (!json || typeof json !== "object" || Array.isArray(json)) throw Error()
        events = json[host === "antigravity" ? "lint-anything" : "hooks"] ?? {}
        if (typeof events !== "object" || Array.isArray(events)) throw Error()
      }
    } catch { unreadable = true }
    const hooks = registrations(host).map(([name, script]) => {
      const groups = events[name]
      const handlers = Array.isArray(groups) ? groups.flatMap(g =>
        host === "antigravity" && !name.endsWith("ToolUse") ? [g] : Array.isArray(g?.hooks) ? g.hooks : []) : []
      const has = (command: string) => handlers.some(h => h?.type === "command" && h.command === command)
      const development = has(developmentRun(host, script))
      const portable = development || has(run(host, script))
      const configured = portable || has(previousRun(host,script))
      let available = false
      if (configured) try {
        const files = development
          ? ["dev/hook.ts", "dev/model.ts", "dev/helper.ts", script === "stop" ? "learning/check.ts" : script === "tool" ? "session/tool.ts" : "learning/prompt.ts"]
          : (script === "stop" ? ["stop", "check"] : [script]).map(s => `${scripts}/${s}.js`)
        const entry = files[0]!
        const root = portable && !lstatSync(entry,{throwIfNoEntry:false}) ? primaryRoot() : ""
        available = root !== null && files.every(file => lstatSync(join(root,file), {throwIfNoEntry: false})?.isFile())
      } catch { /* A broken installation cannot establish availability. */ }
      return { name, configured, available, ...(development && { development }) }
    })
    return { host, path, unreadable, hooks }
  })
}

// A successful transport or batch can still return unusable answers.
// A recovered transport attempt is visible without invalidating the decision.
export function modelHealth(event: TraceSummary, model: ModelTrace) {
  const failures = new Set(event.modelErrors)
  if (model.status !== "ok") failures.add(model.status)
  for (const error of model.errors) if (error && error !== "unavailable") failures.add(error)
  // An unusable escalation can fall back to a primary answer without
  // producing an HTTP request (for example an oversized secondary batch).
  for (const provider of model.providers)
    for (const error of provider.errors) if (error && error !== "unavailable") failures.add(error)
  event.modelRetries ??= 0
  for (const provider of model.providers) for (const request of provider.requests) {
    event.modelRetries += Math.max(0, request.attempts.length - 1)
    const last = request.attempts.at(-1)
    if (last?.error) failures.add(last.error)
    for (const error of request.errors) if (error && error !== "unavailable") failures.add(error)
  }
  if (model.status === "ok" && model.errors.includes("unavailable")) failures.add("No answer")
  if (failures.size) {
    event.modelErrors = [...failures]
    event.incomplete = true
  }
}
