import { join } from "node:path"
import { mkdir, realpath } from "node:fs/promises"
import { messages, request } from "../drafts/feedback.ts"
import { hash } from "../drafts/model.ts"
export { request }
import { output } from "../drafts/data.ts"

export const directory = output + "/comparison"
async function fixtures(split: "dev" | "test") {
  const frozen = (await Bun.file(import.meta.dir + "/../drafts/predictions.json").json())[split].feedback
  const turns = await messages(split)
  if (hash(JSON.stringify(turns)) !== frozen.hash) throw new Error("Feedback fixtures changed")
  const decisions: string[] = split === "dev" ? frozen["previous-guidance"] : frozen.packaged
  if (decisions.length !== turns.length) throw new Error("Missing fixed decisions")
  return turns.map((turn, i) => ({ ...turn, split, index: i, fixed: decisions[i]! }))
}
export const turns = [...(await fixtures("dev")), ...(await fixtures("test"))]
export type Turn = (typeof turns)[number]

export async function prepare(cwd: string, turn: Turn) {
  await mkdir(cwd, { recursive: true })
  cwd = await realpath(cwd)
  const transcript_path = join(cwd, "session.jsonl")
  const contents = request(turn, "", false).contents
  const lines = contents.slice(0, 2).map((m, i) => {
    const role = i ? "assistant" : "user"
    return JSON.stringify({ type: role, cwd, sessionId: turn.id, message: { role, content: m.parts[0]!.text } })
  })
  await Bun.write(transcript_path, lines.join("\n") + "\n")
  await Bun.write(join(cwd, turn.file.path), turn.file.source)
  if (turn.warning)
    await Bun.write(join(cwd, ".lint-anything/rules/active.md"), turn.warning.slice("violation: ".length))
  return JSON.stringify({
    hook_event_name: "UserPromptSubmit",
    session_id: turn.id,
    prompt: turn.user,
    transcript_path
  })
}
