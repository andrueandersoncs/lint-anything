// Build and verify the same consumer graph. Only shipped node positions
// belong in the archive. Keep the publication boundaries used in evaluation.
import { files } from "../package.json"
import { questionOrder } from "../session/question-order.ts"
import { loadRules, validate } from "../session/rules.ts"

export async function packagedRules() {
  const rules = (await loadRules()).filter(r=>files.includes(".lint-anything/session/"+r.id+".md"))
  validate(rules)
  return rules
}

if (import.meta.main) await Bun.write("dist/scripts/starter-order.json",questionOrder(await packagedRules()))
