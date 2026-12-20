import { join } from "node:path"
import { configs, pkg } from "./hosts-project.ts"

// Obtain the hashes of exactly the fixture's own six handlers. An isolated
// inspection process needs no login and never sees a personal config file.
// Pass these acknowledgements only for one invocation of the real client.
export async function codexTrust(binary:string, cwd:string, home:string) {
  const config = "projects." + JSON.stringify(cwd) + '.trust_level="trusted"'
  const env = {HOME:home, CODEX_HOME:join(home,".codex"), PATH:process.env.PATH}
  await Bun.write(join(env.CODEX_HOME,"config.toml"),config+"\n")
  const inspect = Bun.spawn([binary, "app-server", "--stdio"], { cwd, env, stdin: "pipe", stdout: "pipe", stderr: "ignore", timeout: 7000 })
  const packets = [
    { id: 1, method: "initialize", params: { clientInfo: { name: "fixture", version: "0.1.0" }, capabilities: { experimentalApi: true } } },
    { method: "initialized" },
    { id: 2, method: "hooks/list", params: { cwds: [cwd] } }
  ]
  for (const packet of packets) inspect.stdin.write(JSON.stringify(packet)+"\n")
  await inspect.stdin.flush()
  let buffer = ""
  for await (const chunk of inspect.stdout) {
    buffer += new TextDecoder().decode(chunk)
    if (buffer.split("\n").slice(0,-1).some(line => line && JSON.parse(line).id === 2)) break
  }
  inspect.stdin.end()
  await inspect.exited
  const reply = buffer.trim().split("\n").map(row => JSON.parse(row)).find(r => r.id === 2)
  const hooks = reply.result.data[0].hooks
  const prefix = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"; root=$(git rev-parse --show-toplevel) && cd "$root" && bun '
  const allowed = ["stop","prompt","tool"].map(s => prefix + pkg + "/skills/lint-anything/scripts/" + s + ".js codex")
  const own = hooks.filter((hook:any) => hook.sourcePath === join(cwd,configs.codex) && allowed.includes(hook.command))
  if (own.length !== 6) throw Error("hook review failed")
  const state = own.map((hook:any) => JSON.stringify(hook.key)+"={trusted_hash="+JSON.stringify(hook.currentHash)+"}").join(",")
  return ["-c", "projects={"+JSON.stringify(cwd)+'={trust_level="trusted"}}', "-c","hooks={state={"+state+"}}"]
}
