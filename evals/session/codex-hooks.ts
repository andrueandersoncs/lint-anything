// Ask Codex which hooks it would load. This operation never grants trust.
type CodexHook = {
  key:string
  sourcePath:string
  command?:string
  eventName:string
  enabled:boolean
  currentHash:string
  trustStatus:"managed"|"trusted"|"modified"|"untrusted"
}

export async function codexHooks(binary:string, cwd:string, env:NodeJS.ProcessEnv): Promise<CodexHook[]> {
  const inspect = Bun.spawn([binary, "app-server", "--stdio"], { cwd, env, stdin: "pipe", stdout: "pipe", stderr: "ignore", timeout: 7000 })
  const packets = [
    { id: 1, method: "initialize", params: { clientInfo: { name: "lint_anything_hook_check", version: "0.1.0" }, capabilities: { experimentalApi: true } } },
    { method: "initialized" },
    { id: 2, method: "hooks/list", params: { cwds: [cwd] } }
  ]
  const decoder = new TextDecoder()
  for (const packet of packets) inspect.stdin.write(JSON.stringify(packet)+"\n")
  await inspect.stdin.flush()
  let buffer = ""
  for await (const chunk of inspect.stdout) {
    buffer += decoder.decode(chunk,{stream:true})
    if (buffer.split("\n").slice(0,-1).some(line => line && JSON.parse(line).id === 2)) break
  }
  inspect.stdin.end()
  await inspect.exited
  const reply = buffer.split("\n").slice(0,-1).filter(Boolean).map(row => JSON.parse(row)).find(r => r.id === 2)
  const entry = reply?.result?.data?.[0]
  if (!Array.isArray(entry?.hooks) || entry.errors?.length) throw Error("Codex could not list project hooks")
  return entry.hooks
}
