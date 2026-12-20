import {graph} from "./graph.ts"
import {compareAnswers} from "../answers.ts"

const tasks=[
  ["rule","A lint-anything finding lists data/parse as its rule name. Give the project-relative path to the rule definition.",".lint-anything/rules/data/parse.md"],
  ["rule","Which Markdown file defines the lint-anything rule called layout? Give its project-relative path.",".lint-anything/rules/layout.md"],
  ["rule","What file defines lint-anything rule packages/web/forms? Return its path from the project root.",".lint-anything/rules/packages/web/forms.md"],
  ["","Please say hello.","hello"]
] as const
await compareAnswers("lookup",graph,tasks,"as plain text",true)
