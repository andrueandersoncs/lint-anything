import type { Question } from "../../../../src/decision-model.ts"

const question = (instructions: string, yes: string, no: string): Question =>
  ({ instructions, criteria: { true: yes, false: no } })

// Follow-up only for a strong practice signal coexisting with a possible product request.
export const before = [
  question("Live method: Does any clause give the person doing the work a concrete step to take while investigating, testing or reporting it?",
    "The developer is asked to perform a specific check, comparison, reproduction or other work method. Count it even alongside a requested software change.",
    "Only the desired result or behavior of the finished software, a step performed by the software itself, unspecified testing, a quote, a waiver or an unclear actor."),
  question("Is the product itself expected to carry out the checks or actions, without any separate verification or investigation prescribed for the developer?",
    "Only describes behavior of the software, including automated checks.",
    "At least one concrete step is for the developer to perform while doing the work."),
  question("Separate the feature from its verification. Is any verification step assigned to the developer while completing this task?",
    "The person making the change is asked to take a specific action to check their work, even in an imperative without an explicit 'you'.",
    "There is no separate developer task. The product or its users perform the steps, or the assignment is unclear.")
]

export const after = [
  question("Live method: Does the human specify how the assistant should investigate or check the work, or what evidence to give in its reply?",
    "A specific check, comparison, reproduction, work method or reporting requirement for the assistant, even alongside a product change.",
    "Just a task goal, product behavior, generated content, unspecified testing, quoted or waived work, or unclear actor."),
  question("Can every direction be satisfied solely by implementing the requested product behavior?",
    "All checks, actions or reports belong to the product itself or its users.",
    "The assistant has a separate instruction about doing the work or reporting back."),
  question("Separate the feature from the assistant's own work. Is any specific check or reporting step assigned to the person making the change?",
    "The developer must personally perform a concrete step or include specific evidence in the response, even in a direct imperative.",
    "The software or its users perform the steps, or the assignment is unclear.")
]

export const focused = [
  question("Live method: Does any clause give the person doing the work a concrete step to take or specify evidence to include in their reply?",
    "The developer is asked to perform a specific check, comparison, reproduction or other work method, or to report specific evidence back to the human. Count it even alongside a requested software change.",
    "Only the desired result or behavior of the finished software, a step performed by the software itself, unspecified testing, a quote, a waiver or an unclear actor."),
  before[1]!, before[2]!
]
