// Offline by default. Check every saved authoring example in the real graph.
import {recorded} from "../decision.ts"
import {loadRules} from "../../../../session/rules.ts"
import {verifyTraces} from "../../../../session/learning-store.ts"
import {replay,type Suites} from "../../../../session/replay.ts"
const rules = await loadRules()
const suites:Suites = new Map()
for (const rule of rules) if(rule.criteria) {
  const examples = await Bun.file(".lint-anything/examples/session/"+rule.id+".json").json()
  verifyTraces(examples)
  suites.set(rule.id,examples)
}
if (suites.size !== 6) throw Error("Unexpected active rules")
await replay(rules,suites,await recorded("skill-use/development"),[],"Saved")
