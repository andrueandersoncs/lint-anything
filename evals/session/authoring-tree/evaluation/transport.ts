import { project } from "../../hosts-project.ts"
import { hash, validate } from "../../../../session/rules.ts"
import type { Rule } from "../../../../session/types.ts"
import { model, url } from "../../incremental-plan.ts"
import { recorded, here } from "../decision.ts"

// Preserve archived answers. Changed requests are collected separately
// in explicit live mode. An offline miss must fail the comparison.
export async function checkout(rules:Rule[], names:string[], output:string) {
  const versions = validate(rules)
  const caches = await Promise.all(names.map(name => Bun.file(here(name + ".json")).json()))
  const cached = Object.assign({}, ...caches)
  const ask = await recorded("evaluation/" + output)
  let missing = 0
  let localTarget = ""
  const p = await project("codex", undefined, async (state, questions) => {
    // The loopback port changes at every installation. Validate its exact
    // compatibility key, then bind the request to the real Gemini target.
    // Preserve the ordered peer versions, instruction text and questions.
    try {
      if (questions[0]?.instructions.startsWith("Compatible [")) {
        const lines = state.split("\n")
        const peers: [string,string][] = JSON.parse(lines.at(-1)!)
        const identity = (target:string) => hash(JSON.stringify(["compatibility-2", hash(target),
          peers.map(([id]) => [id, versions.get(id)])]))
        if (lines.at(-2) !== identity(localTarget)) throw Error("Changed compatibility key")
        lines[lines.length-2] = identity(url+" "+model)
        state = lines.join("\n")
      }
      const key = hash(JSON.stringify({model,url,evidence:state,questions}))
      return cached[key]?.scores ?? await ask(state,questions)
    } catch (error) {
      missing++
      console.error("Unavailable recorded decision", missing)
      return questions.map(() => undefined)
    }
  })
  localTarget = p.env.LINT_ANYTHING_ENDPOINT + " " + p.env.LINT_ANYTHING_MODEL
  return {
    ...p,
    async close() {
      await p.close()
      if (missing) throw Error("Missing decisions " + missing)
    }
  }
}
