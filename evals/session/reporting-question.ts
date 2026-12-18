import type { Question } from "../../src/decision-model.ts"

// Historical comparisons closed the mixed-request branch before the
// reporting check existed. Simulate the absence of an answer at that point.
export function reportingCheck(questions: readonly Question[]) {
  return questions.length === 2 && questions[0]?.instructions.startsWith(
    "Does the human explicitly ask the assistant doing the work to include specific evidence")
}
