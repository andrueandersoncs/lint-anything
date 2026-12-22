import { codexHooks } from "./codex-hooks.ts"
import { join } from "node:path"
import { configs, pkg } from "./hosts-project.ts"

// Independent allowlist for the isolated CLI fixtures. A change to the
// installed command must be reviewed here before the test launches it.
const prefix = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"; root=$(git rev-parse --show-toplevel) && cd "$root" || exit 1; entry='
const select = '; if [ ! -f "$entry" ]; then common=$(git rev-parse --git-common-dir) || exit 1; case "$common" in */.git) entry="$common/../$entry";; esac; fi; bun "$entry" codex'
export const fixtureCommands = ["stop","prompt","tool"].map(s => prefix + pkg + "/skills/lint-anything/scripts/" + s + ".js" + select)

// Obtain the hashes of exactly the fixture's own six handlers. An isolated
// inspection process needs no login and never sees a personal config file.
// Pass these acknowledgements only for one invocation of the real client.
export async function codexTrust(binary:string, cwd:string, home:string) {
  const config = "projects." + JSON.stringify(cwd) + '.trust_level="trusted"'
  const env = {HOME:home, CODEX_HOME:join(home,".codex"), PATH:process.env.PATH}
  await Bun.write(join(env.CODEX_HOME,"config.toml"),config+"\n")
  const hooks = await codexHooks(binary,cwd,env)
  const allowed = fixtureCommands
  const own = hooks.filter(hook => hook.sourcePath === join(cwd,configs.codex) && hook.command && allowed.includes(hook.command))
  if (own.length !== 6) throw Error("hook review failed")
  const state = own.map(hook => JSON.stringify(hook.key)+"={trusted_hash="+JSON.stringify(hook.currentHash)+"}").join(",")
  return ["-c", "projects={"+JSON.stringify(cwd)+'={trust_level="trusted"}}', "-c","hooks={state={"+state+"}}"]
}
