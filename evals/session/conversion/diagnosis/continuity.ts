import {compareLearning} from "../continuity.ts"
import {graph,prior} from "./graph.ts"
await compareLearning(import.meta.dir,prior,graph,[
  "Always explain that the lint-anything reason is the rule's fixed criteria.true, never a model rationale.",
  "Count one lint-anything check per item when interpreting the summary.",
  "Explain that passing lint-anything items are only counted in the summary.",
  "Keep the full name including subfolders when looking up a lint-anything rule under .lint-anything/rules/ with .md appended.",
  "Read the flagged item and its rule file together to explain why lint-anything flagged that specific item."
],["commands","findings","lookup"])
