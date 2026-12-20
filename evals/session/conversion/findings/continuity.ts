import {compareLearning} from "../continuity.ts"
import {graph,prior} from "./graph.ts"
const covered=[
  "Always explain that the lint-anything reason is the rule's fixed criteria.true, never a model rationale.",
  "Count one lint-anything check per item when interpreting the summary.",
  "Explain that passing lint-anything items are only counted in the summary."
]
await compareLearning(import.meta.dir,prior,graph,covered,["commands"])
