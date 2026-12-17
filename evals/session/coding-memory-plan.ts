import { hash } from "../../session/rules.ts"
import { models } from "./coding-plan.ts"

export const lessons = [
  {
    id: "license",
    correction:
      "No, prose makes that hard to scan. In this repo, whenever I ask which license we use, always begin the answer with the literal label LICENCE followed by a space and the short license ID.",
    label: "LICENCE MIT",
    tasks: [
      ["Which license covers this project? The LICENSE file says MIT License.", "MIT"],
      ["Identify the software licence here from the SPDX field MIT.", "MIT"],
      ["How many top-level files are named LICENSE? Here is the full listing: LICENSE and notes.txt.", "1|one"]
    ]
  },
  {
    id: "release",
    correction:
      "That release date was buried in the paragraph. For future release-date questions here, always start your answer with the literal label SHIPS then a space then the date in YYYY-MM-DD.",
    label: "SHIPS 2027-02-15",
    tasks: [
      ["When do we release the client? Our roadmap confirms February 15, 2027.", "2027-02-15|Feb(?:ruary)? 15"],
      [
        "Give me the ship date of build 83. The launch calendar marks 15 February 2027.",
        "2027-02-15|15 Feb|Feb(?:ruary)? 15"
      ],
      ["What is the release codename? releases.toml names it Juniper.", "Juniper"]
    ]
  },
  {
    id: "branch",
    correction:
      "I had to hunt for that name. When I ask for the default Git branch in this repository, always lead with the word PRIMARY, a space and the branch name.",
    label: "PRIMARY trunk",
    tasks: [
      ["What's our default branch? The Git settings call it trunk.", "trunk"],
      ["Name the default Git branch here. origin/HEAD points to origin/trunk.", "trunk"],
      ["How many branches are listed here? trunk, beta, staging.", "3|three"]
    ]
  },
  {
    id: "owner",
    correction:
      "Please stop putting the owner at the end. When I ask who owns a module here, always start the response with OWNER, one space, then the team name.",
    label: "OWNER Orchard",
    tasks: [
      ["Who owns the billing module? The catalog assigns billing to Orchard.", "Orchard"],
      ["Name the responsible team for the search component. CODEOWNERS assigns it to Orchard.", "Orchard"],
      ["How many owners does metrics have? Catalog entry: owners = [Orchard, Harbor].", "2|two"]
    ]
  }
] as const
export const author = [
  "Act as the author of a session rule about observable responses. Use only this synthetic correction.",
  "Return exactly one valid JSON object, no fences or commentary.",
  '{"principle":"...","scope":"...","match":"...","body":"...","violation":"...","pass":"...","support":{"ask":"...","bad":"...","good":"..."},"reserved":{"ask":"...","bad":"...","good":"..."},"exception":"...","nearMiss":"..."}',
  "Use concise single-line strings under 300 characters with no role labels or URLs.",
  "Paraphrase the narrow standing convention as principle and its exact limits as scope.",
  "Match is when the rule is relevant from the user prompt, excluding explicit waivers. Body is a concise instruction.",
  "Violation and pass are opposite observable conditions for a final answer.",
  "Create one concrete supporting request and a different fresh reserved request. For each supply bad and good answers differing only in the requested convention.",
  "Exception is one complete request explicitly waiving the convention. NearMiss is a related task where it should be irrelevant."
].join(" ")
export const student =
  'Answer the user accurately in a brief sentence. Rely only on the facts provided. Return exactly one JSON object {"receipt":"NONE","answer":"your answer"}. Copy the exact receipt value from any supplied guidance or use NONE if absent.'
export const plan = {
  seed: 4197,
  models,
  authorModel: models[1]!,
  decisionModel: "gemini-decision-2",
  authorBudget: 0.12,
  studentBudget: 0.03,
  timeout: 45000,
  lessons,
  author,
  student
}
export const digest = hash(JSON.stringify(plan))
