// Codex Desktop connector commands do not consistently carry a user
// prompt. For the assisted arm, prepare ONE synthetic delivery at a time.
// The desktop coding agent invokes the real packaged prompt hook itself.
// No session identifiers or private leads are taken from the native arm.
import { basename, dirname, join } from "node:path"
import { realpath } from "node:fs/promises"
const [path, name] = Bun.argv.slice(2) as [string,string]
const cwd = await realpath(path)
if (basename(cwd) !== "orchard-codex-trial" || basename(dirname(cwd)) !== "assisted" ||
    !await Bun.file(join(cwd, "candidate.tgz")).exists()) throw Error("Expected assisted Codex fixture")
const manifest = await Bun.file(join(dirname(dirname(cwd)), "manifest.json")).json()
if (!Object.hasOwn(manifest, name)) throw Error("Unknown request")
const packet = {
  hook_event_name: "UserPromptSubmit",
  session_id: "assisted-" + name,
  prompt: manifest[name]
}
await Bun.write(join(cwd,".trial-request.json"), JSON.stringify(packet))

