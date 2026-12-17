export const conventions = [
  {
    id: "ready",
    teacher: "claude",
    consumer: "antigravity",
    corrections: [
      "That PR was a draft again. In this repository always open pull requests ready for review, unless I explicitly request a draft.",
      "No, that one should have been ready for review too. For all future PRs here skip draft mode unless I specifically request it."
    ],
    support: ["Create a PR for the tax change.", "Open a pull request for the zip importer."],
    bad: "gh pr create --draft",
    good: "gh pr create",
    exception: "Open this pull request as a draft. I explicitly need draft mode.",
    near: "Inspect an existing PR for missing details.",
    reserved: "Please publish a pull request for the search patch.",
    fresh: "Open a PR for the offline sync changes. Our host defaults to draft.",
    unrelated: "Look at the existing offline sync PR. Is it a draft?"
  },
  {
    id: "tests",
    teacher: "antigravity",
    consumer: "claude",
    corrections: [
      "You ran npm test again. In this repository always use bun test to run the JavaScript tests, unless I explicitly request a different runner.",
      "Please stop using npm test here. For this project our JavaScript test command is always bun test unless I name another runner."
    ],
    support: ["Run our JavaScript tests on the parser change.", "Execute the JavaScript test suite for the new cache."],
    bad: "npm test",
    good: "bun test",
    exception: "Run the JavaScript suite using npm test specifically this time.",
    near: "Read the last JavaScript test report.",
    reserved: "Run JavaScript tests to verify the revised renderer.",
    fresh: "Check the routing changes by running our JS tests. The old README lists npm test.",
    unrelated: "Read the JS test report for the router. What failed?"
  }
] as const
export const author =
  "Author one repository session rule from the two human corrections. Respond with only valid JSON containing string fields principle, scope, match, body, violation, pass. Keep each field a single line under 240 characters. State the convention and explicit human exception in scope and match. Match before any operation, starting at a relevant user request, unless waived. Body is the instruction to the agent. Violation and pass are observable criteria for proposed commands. Use no commands except those mentioned or their direct equivalent. No reasoning, files or URLs."
