// AC 2.1 development trial. Hold guidance, evidence and criteria constant.
// Specify the boundaries of each topic in the applicability condition.
import { rules } from "./scenarios.ts"

const matches:Record<string,string> = {
  conversation:"The user asks for an explanation or questions the merits of an earlier decision or change.",
  work:"The user requests a change to code, testing of a fix, or creation of a pull request.",
  why:"The user asks for the reason for a prior change. A simultaneous request to fix it is allowed. Doubt about whether an approach works, by itself, is outside this scope.",
  judgment:"The user expresses disagreement, skepticism or a challenge to the merits of a decision. A neutral request for an explanation does not qualify.",
  verify:"The user asks to check that a change works or run verification. A request to make changes alone does not qualify.",
  reproduce:"The user requests a bug repair and describes a defect or identifies a bug. Exclude generic edit requests and any task where the user waives reproduction.",
  ready:"The user asks the agent to create a pull request for review. Exclude discussion, explicit requests for a draft and tasks that do not mention a PR or pull request.",
  intent:"The user asks to modify the implementation, including fixing a defect. Opening a pull request, discussing it or checking code without a request to change code does not qualify."
}
export const bounded = rules.map(rule=>({...rule,match:matches[rule.id]!}))
