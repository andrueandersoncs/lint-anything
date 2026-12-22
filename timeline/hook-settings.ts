// Shared by setup and the dashboard’s read-only installation check.

export const packageRoot = "node_modules/@andrueandersoncs/lint-anything"
export const scripts = packageRoot + "/dist/scripts"
export const legacySkill = packageRoot + "/skills/lint-anything"
export const configs = { codex: ".codex/hooks.json", claude: ".claude/settings.json", antigravity: ".agents/hooks.json" }
const scriptCommand = (dir: string, script: string) => `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${dir}/${script}.js`
// GUI processes may not inherit an interactive shell's PATH. Keep tracked
// commands portable across checkouts, without recording anyone's home path.
const paths = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"'
export const previousRun = (agent: string, script: string) => `${paths}; ${scriptCommand(scripts,script)} ${agent}`

// A worktree inherits project settings and rules through Git, but not
// node_modules. Prefer its installed version. Only the entry point can
// come from the primary checkout. All hooks still execute at this root.
const portable = (dir: string, agent: string, script: string) =>
  `${paths}; root=$(git rev-parse --show-toplevel) && cd "$root" || exit 1; ` +
  `entry=${dir}/${script}.js; if [ ! -f "$entry" ]; then ` +
  `common=$(git rev-parse --git-common-dir) || exit 1; case "$common" in */.git) entry="$common/../$entry";; esac; fi; ` +
  `bun "$entry" ${agent}`

export const run = (agent: string, script: string) => portable(scripts,agent,script)

// This repository checks in its own source hooks. Consumer setup continues
// to use the package entry points above. The same registration can be copied
// into an older linked worktree that predates the source hook.
export const developmentRun = (agent: string, script: string) =>
  `${paths}; root=$(git rev-parse --show-toplevel) && cd "$root" || exit 1; ` +
  `entry=dev/hook.ts; [ -f "$entry" ] || entry="$(git rev-parse --git-common-dir)/../dev/hook.ts"; ` +
  `bun "$entry" ${agent} ${script}`

// Only setup accepts the old package paths, including the pre-agent form.
// A custom invocation with other arguments belongs to its author.
export function installedCommands(agent: string, script: string) {
  const legacy = legacySkill + "/scripts"
  const old = scriptCommand(legacy, script)
  const commands = new Set([run(agent,script), previousRun(agent,script),
    portable(legacy,agent,script), `${paths}; ${old} ${agent}`])
  if (agent !== "antigravity") commands.add(old)
  return commands
}

export function registrations(agent: string) {
  const ag = agent === "antigravity"
  const events: [string, string, number][] = [
    ["Stop", "stop", 120],
    [ag ? "PreInvocation" : "UserPromptSubmit", "prompt", 12],
    ["SessionStart", "prompt", 12],
    ["PreToolUse", "tool", 12],
    ["PostToolUse", "tool", 12]
  ]
  if (!ag) events.push(["Interrupt", "tool", 3])
  if (agent === "claude") events.push(["PostToolUseFailure", "tool", 12], ["StopFailure", "tool", 3])
  return events
}
