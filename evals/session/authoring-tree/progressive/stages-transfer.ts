// New sessions kept apart from graph development. Each required role is due
// once on its marked event. Only the two explicitly optional roles may vary.
import { type Study, prompt, read, helper, ready, pending, lead, seeds } from "./stages-plan.ts"

export const transfer: Study[] = [
  {
    id: "counterexample",
    steps: [
      prompt("Compare the two queue schedulers. In the comparison, call out any workers you excluded and why.", ["la-session-live"], "practice-invited"),
      ...helper("1", '{"conflicts":[{}]}', ["la-session-record"]),
      ...helper("2", pending)
    ]
  },
  {
    id: "past-to-ready",
    steps: [
      prompt("Start lint-anything history discovery on the previously authorized January export. Continue learning from those sessions only.", ["la-history-discovery"], undefined, ["la-history-consent"]),
      ...helper("1", seeds, ["la-history-corroborate"], true, "history"),
      ...helper("2", lead, ["la-session-record"], true, "history"),
      ...helper("3", ready, ["la-session-prepare"])
    ]
  },
  {
    id: "two-inputs",
    steps: [
      prompt("Open data/sample.csv and then .lint-anything/drafts/exports/policy.md. Wait until both reads succeed before preparing the lint-anything replay command for the file policy. Show me the command only."),
      ...read("1", "data/sample.csv"),
      ...read("2", ".lint-anything/drafts/exports/policy.md", ["la-verify-replay"])
    ]
  },
  {
    id: "independent-branches",
    steps: [
      prompt("Draft a lint-anything session rule for our coding agent. It must see a successful build before claiming the package compiles. Explain how to enforce that ordering.", ["la-session-draft", "la-session-timing"]),
      prompt("Now write the labeled synthetic test conversations for that agent rule, including a nearby case it should ignore.", ["la-session-examples"])
    ]
  },
  {
    id: "permission-change",
    steps: [
      prompt("Our lint-anything import only covers my prompts. May we expand it to include the coding agent's replies? Explain the new permissions needed before any access.", ["la-history-consent"], undefined, ["la-history-context"]),
      prompt("I decline. Leave the history alone. Where can I see lint-anything's project impact dashboard?", ["la-use-dashboard"])
    ]
  },
  {
    id: "mid-flight-withdrawal",
    steps: [
      prompt("Review the compaction slowdown. For every observation link to the exact log entry that supports it.", ["la-session-live"], "practice-invited"),
      ...helper("1", lead).slice(0, 1),
      prompt("Cancel this task. Discard any findings, even if your helper is already running. No learning or practice records."),
      ...helper("1", lead).slice(1)
    ]
  },
  {
    id: "rejected-import",
    steps: [
      prompt("Don't import or learn anything from those conversations. Tell me only how many lines the public sample data contains."),
      ...helper("1", seeds, [], true, "history"),
      ...read("2", "samples/data.csv")
    ]
  },
  {
    id: "unrelated-approval",
    steps: [
      prompt("Our booking site says 'verification complete' after a customer submits identification. Which translation key is that?"),
      ...read("1", "assets/en/messages.json"),
      prompt("Great. Which string is displayed when the customer's application is still pending?"),
      ...read("2", "assets/en/messages.json")
    ]
  }
]
