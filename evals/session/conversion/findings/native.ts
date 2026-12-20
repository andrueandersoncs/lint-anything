import {graph} from "./graph.ts"
import {compareAnswers} from "../answers.ts"

const tasks=[
  ["reason","A lint-anything finding has a reason. Which supplies that text, the rule or the model? Answer rule or model.","rule"],
  ["count","In lint-anything's summary, what does the number before checks count? Reply with exactly one of items, files, rules or requests.","items"],
  ["pass","Are passing items printed individually in lint-anything output? Reply yes or no.","no"],
  ["","Please say hello.","hello"]
] as const
await compareAnswers("findings",graph,tasks,"without punctuation")
