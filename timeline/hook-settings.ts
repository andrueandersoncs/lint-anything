// Shared by setup and the dashboard’s read-only installation check.

export const packageRoot = "node_modules/@andrueandersoncs/lint-anything"
export const scripts = packageRoot + "/dist/scripts"
export const legacySkill = packageRoot + "/skills/lint-anything"
export const configs = { codex: ".codex/hooks.json", claude: ".claude/settings.json", antigravity: ".agents/hooks.json" }
const scriptCommand = (dir: string, script: string) => `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${dir}/${script}.js`
// GUI processes may not inherit an interactive shell's PATH. Keep tracked
// commands portable across checkouts, without recording anyone's home path.
const paths = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"'
export const run = (agent: string, script: string) => `${paths}; ${scriptCommand(scripts,script)} ${agent}`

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
  const old = scriptCommand(legacySkill + "/scripts", script)
  const commands = new Set([run(agent,script), `${paths}; ${old} ${agent}`])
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
