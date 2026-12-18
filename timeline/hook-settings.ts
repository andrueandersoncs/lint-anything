// Shared by setup and the dashboard’s read-only installation check.

export const skill = "node_modules/@andrueandersoncs/lint-anything/skills/lint-anything"
export const configs = { codex: ".codex/hooks.json", claude: ".claude/settings.json", antigravity: ".agents/hooks.json" }
export const oldCommand = (script: string) => `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${skill}/scripts/${script}.js`
// GUI processes may not inherit an interactive shell's PATH. Keep tracked
// commands portable across checkouts, without recording anyone's home path.
const paths = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"'
export const run = (agent: string, script: string) => `${paths}; ${oldCommand(script)} ${agent}`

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
