import {original as control} from "../../conversion/sources.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { documents, render } from "./control.ts"
import { screened } from "../../../../session/privacy.ts"

export const original = render(await documents(control))

export const model = "claude-sonnet-5-5"
const { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG } = process.env
const env = { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1" }
export async function author(system: string, prompt: string, preservePackage = false) {
  const cwd = await mkdtemp(join(tmpdir(), "lint-plan-"))
  const start = performance.now()
  try {
    const p = Bun.spawn(["claude","-p","--model",model,"--restricted","--tools","","--setting-sources","project",
      "--disable-slash-commands","--strict-mcp-config","--no-session-persistence","--system-prompt",system,
      "--output-format","json","--max-budget-usd","0.30",prompt],
      {cwd,env,stdin:"ignore",stdout:"pipe",stderr:"ignore",timeout:45000})
    const [raw, code] = await Promise.all([p.stdout.text(),p.exited])
    const parsed = JSON.parse(raw || "{}")
    const last = Array.isArray(parsed) ? parsed.at(-1) : parsed
    const rawPlan = String(last?.result ?? "").trim()
    const output = preservePackage ? rawPlan : rawPlan
      .replaceAll("node_modules/@andrueandersoncs/lint-anything/skills/lint-anything","$skill")
      .replaceAll("node_modules/@andrueandersoncs/lint-anything","$skill/../..")
      .replaceAll("@andrueandersoncs/lint-anything","<lint-anything package>")
    const failure = code || last?.is_error || !(model in (last?.modelUsage ?? {})) ? "host" :
      !screened(output.replaceAll("@andrueandersoncs/lint-anything", "public-package").replaceAll("```",""), 6000) ? "screen" : undefined
    const usage = last?.usage
    return {draft:failure?"":output, failure, model, cost:last?.total_cost_usd??0, ms:Math.round(performance.now()-start),
      input:(usage?.input_tokens??0)+(usage?.cache_read_input_tokens??0)+(usage?.cache_creation_input_tokens??0),
      output:usage?.output_tokens??0}
  } finally { await rm(cwd, {recursive:true,force:true}) }
}
