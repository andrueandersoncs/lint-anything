// Development only. The local Git config is shared by linked worktrees,
// never by clones. Use one complete model configuration, never a key from
// one source with a URL from another. Do not source a shell script.
import { dirname, isAbsolute, join } from "node:path"
import { existsSync } from "node:fs"
import { parseEnv } from "node:util"

const settings = ["LINT_ANYTHING_ENDPOINT","LINT_ANYTHING_MODEL","LINT_ANYTHING_API_KEY",
  "LINT_ANYTHING_SECONDARY_ENDPOINT","LINT_ANYTHING_SECONDARY_MODEL","LINT_ANYTHING_SECONDARY_API_KEY",
  "CLOUDFLARE_ACCOUNT_ID","CLOUDFLARE_AUTH_TOKEN"]
if (!settings.some(key => process.env[key] !== undefined)) {
  const file = await Bun.$`git config --local --no-includes --path --get lint-anything.developmentEnv`.quiet().nothrow()
  if (file.exitCode === 0 && isAbsolute(file.text().trim())) {
    const text = await Bun.file(file.text().trim()).text().catch(()=>"")
    const values = parseEnv(text)
    for (const key of settings) {
      const raw = values[key]
      if (raw === undefined) continue
      // Bun dotenv files often alias a provider key. Resolve a single
      // variable within the same private file, never from the host.
      const alias = /^\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)\})$/.exec(raw)
      const value = alias ? values[(alias[1] ?? alias[2])!] : raw
      if (value !== undefined) process.env[key] = value
    }
  }
}

// A fresh Git worktree has source and rules, but no installed dependencies.
// Load one complete engine with its own dependencies. Keep this entry
// point's rules and the working checkout's storage in either case.
const source = dirname(import.meta.dir)
let engine = source
if (!existsSync(join(source,"node_modules"))) {
  const git = await Bun.$`git rev-parse --path-format=absolute --git-common-dir`.quiet()
  const primary = dirname(git.text().trimEnd())
  if (existsSync(join(primary,"dev/hook.ts")) && existsSync(join(primary,"node_modules")))
    engine = primary
}
const rules: typeof import("../session/rules.ts") = await import(join(engine,"session/rules.ts"))
rules.useDevelopmentGraph(source)
// Keep the agent in argv[2], just like the installed commands.
switch (Bun.argv[3]) {
  case "prompt": await import(join(engine,"learning/prompt.ts")); break
  case "tool": await import(join(engine,"session/tool.ts")); break
  case "stop": {
    const { runStop } = await import(join(engine,"learning/check.ts"))
    await runStop().catch(() => {})
    break
  }
  default: throw Error("Unknown development hook")
}
