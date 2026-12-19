import { eligibility } from "../../eligibility.ts"
import { candidate, refined } from "./graph.ts"
import { revision } from "./revision.ts"
import { catalog, compare } from "./measure.ts"
import { live, save } from "../../decision.ts"

const [before, first, second] = await Promise.all([refined(), candidate(), revision()])
const result = {
  initial: await compare(before, first, catalog),
  revised: await compare(first, second, catalog),
  cumulative: await compare(before, second, catalog),
}
const path = import.meta.dir + "/results.json"
if (live) save(path, result)
else if (!Bun.deepEquals(result, await Bun.file(path).json())) throw Error("Replay changed")
eligibility(
  "Progressive disclosure",
  result.cumulative.every((r) => r.pass)
)
