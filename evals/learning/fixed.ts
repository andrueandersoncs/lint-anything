// Frozen fixed-guidance baseline for the comparisons. This file stays out of the package.
import guidance from "./drafts/previous-guidance.txt" with { type: "text" }

const event = await Bun.stdin.json()
if (event.hook_event_name === "UserPromptSubmit" && event.prompt?.trim() && event.session_id?.trim()) {
  const token = new Bun.CryptoHasher("sha256").update(event.session_id).digest("hex").slice(0, 16)
  const additionalContext = guidance.trim() + " Session token " + token + "."
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: event.hook_event_name, additionalContext } }))
}
