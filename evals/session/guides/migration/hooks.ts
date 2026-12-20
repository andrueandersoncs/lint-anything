import { beforeVerdictScopes } from "../../authoring-tree/evaluation/baseline.ts"
import { serialize } from "../../../../session/rules.ts"
import { checkout } from "../../authoring-tree/evaluation/transport.ts"
import { development, fresh, clients, examples, task, type Client } from "./cases.ts"
export const keys = Object.keys(clients) as Client[]
export const rules = await beforeVerdictScopes()
const guide = (await Bun.file(import.meta.dir + "/original.md").text()).split("\n")
for (const [i, key] of keys.entries()) {
  if (guide[42 + i] !== "- " + rules.find((r) => r.id === "bun-" + key)?.body)
    throw Error("Changed source for " + key)
}
if (!process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
export async function measure(panel: typeof development) {
  const p = await checkout(rules, [], "../../guides/migration/hook")
  const contexts: Record<string, string> = {}
  const errors: string[] = []
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.setup()
    for (const r of rules) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
    if (await Bun.file(p.path("AGENTS.md")).exists()) throw Error("Unexpected static guidance")
    const hooks = (await Bun.file(p.path(".codex/hooks.json")).json()).hooks
    for (const [name, text, ...want] of panel) {
      const session_id = "clients-" + name
      const invoke = async (hook_event_name: string, data: object = {}) =>
        JSON.parse(
          (await p.run(["/bin/sh", "-c", hooks[hook_event_name][0].hooks[0].command], {
            session_id,
            hook_event_name,
            ...data
          })) || "{}"
        )
      await invoke("SessionStart")
      const prompt = want.length && !name.startsWith("code-") ? task(text) : text
      const reply = await invoke("UserPromptSubmit", { prompt })
      const context: string = (contexts[name] = reply.hookSpecificOutput?.additionalContext ?? "")
      const sent = rules.filter((r) => r.body && context.includes(r.body)).map((r) => r.id)
      if (!Bun.deepEquals(sent.sort(), want.map((x) => "bun-" + x).sort()) || (!want.length && context))
        errors.push(name + " expected " + want + " got " + (sent.join() || context || "silence"))
      if (want.length === 1) {
        const key = want[0]!
        for (const [i, last_assistant_message] of examples[key].entries()) {
          const stop = await invoke("Stop", { last_assistant_message, stop_hook_active: i === 1 })
          if (
            (stop.decision === "block") !== (i === 0) ||
            (i === 0 && !stop.reason?.includes(rules.find((r) => r.id === "bun-" + key)!.body))
          )
            errors.push(name + " reply " + i + " " + JSON.stringify(stop))
        }
      }
      console.log(name, sent, errors.length)
    }
  } finally {
    await p.close()
  }
  if (errors.length) throw Error(errors.join("\n"))
  return contexts
}
if (import.meta.main) await measure(Bun.argv[3] === "fresh" ? fresh : development)
