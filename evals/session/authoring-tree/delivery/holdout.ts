// Give the author only the prompt. Use needs for delivery scoring and the
// rubric for answer scoring. Accept equivalent actions, one point apiece,
// unless the answer also recommends something that contradicts the point.
type Section = "replay" | "review" | "structure" | "history"

export const tasks: {
  id: string
  topic: Section
  needs: Section[]
  prompt: string
  rubric: [string, string, string]
}[] = [
  {
    id: "units",
    topic: "replay",
    needs: ["replay"],
    prompt: "Help me replay a lint-anything rule for durations. The entire file jobs/delay.ts changed from `wait(60)` to two lines, `const delay = seconds(60)` then `wait(delay)`. The selector picks out wait calls. Draft the contents of delay.json and the Bun command to try it against draft.md. The skill directory is in $skill.",
    rubric: [
      "Sets path to jobs/delay.ts and gives before the source wait(60) and line 1.",
      "Gives after both corrected lines in order in source and sets line to 2.",
      "Invokes bun \"$skill/scripts/replay.js\" draft.md delay.json."
    ]
  },
  {
    id: "stencil",
    topic: "replay",
    needs: ["replay"],
    prompt: "Add an allowed example to our lint-anything file rule for invoice templates. billing/total.html consists of `<output>0</output>`. Show the JSON addition to templates.json and the Bun command to replay the draft in amounts.md. We also keep examples for this rule in credits.json and refunds.json. The skill is at $skill.",
    rubric: [
      "Appends a uniquely named entry to cases with expect set to pass, preserving the original pair.",
      "Uses path billing/total.html, source <output>0</output> and line 1.",
      "Uses bun \"$skill/scripts/replay.js\" amounts.md with templates.json, credits.json and refunds.json in one invocation."
    ]
  },
  {
    id: "spans",
    topic: "replay",
    needs: ["replay"],
    prompt: "How should I reproduce and interpret these two lint-anything replay results for file rules? Give the Bun commands with the skill at $skill. For padding.md and layout.json the allowed line has two covering items, one pass and one uncertain. For currency.md and prices.json the selector returns items but none cover the expected violation line. What exit statuses should I expect?",
    rubric: [
      "Uses bun \"$skill/scripts/replay.js\" with padding.md layout.json and separately with currency.md prices.json, rule first each time.",
      "Predicts exit 1 for layout because every item covering the allowed line must pass.",
      "Predicts exit 2 for prices because missing the target line prevents verification even with other items selected."
    ]
  },
  {
    id: "headers",
    topic: "review",
    needs: ["review"],
    prompt: "I want to put a new lint-anything file rule for CSV headers through review. I've drafted the wording and have one bad header and three good ones for tuning. What's missing before I can ask the helper to activate it? Give me the draft file layout and the minimum evidence still needed.",
    rubric: [
      "Places policy.md and examples.json in .lint-anything/drafts/<name>/.",
      "Requires at least one more development violation to reach two violations and three passes.",
      "Reserves an additional unseen mistake and fix in a separate final.json, outside development."
    ]
  },
  {
    id: "palette",
    topic: "review",
    needs: ["review"],
    prompt: "Finish reviewing the lint-anything file rule change in .lint-anything/drafts/palette/. The existing rule should also require shared colors in chart legends. Development passed and the fresh pair is ready. Give me the Bun invocation with its JSON input, using $skill for the skill directory. How does the rule go live and where can I inspect the verdicts?",
    rubric: [
      "Runs bun \"$skill/scripts/review.js\" once with JSON on stdin naming palette and summarizing the chart legend change in correction.",
      "Leaves activation to the helper after both development and the separate final pair pass.",
      "Locates original and draft verdicts in .lint-anything/history/palette/."
    ]
  },
  {
    id: "manifest",
    topic: "review",
    needs: ["review"],
    prompt: "Review just activated a revised lint-anything rule for package manifests, folding a second file rule into it. We also fixed an actual package typo as requested. What project check comes next and how should I recover if that check fails? We saved the original files.",
    rubric: [
      "Runs bunx lint-anything from the project root after activation.",
      "On scan failure moves the revision back to drafts and restores the previous rules and examples, including the retired files, keeping the typo fix.",
      "Appends the rollback and its reason to the review record."
    ]
  },
  {
    id: "handoff",
    topic: "structure",
    needs: ["structure"],
    prompt: "Can we simplify our lint-anything session tree? Two root instructions match a request for a shift handoff. They say it in different words. One also applies when the agent volunteers a handoff after an incident. Keep those triggers and both instructions. Which helper action would you use, and what needs to go in the proposal?",
    rubric: [
      "Chooses restructure in review-session.js rather than refactor for nonidentical conditions or consolidation of different obligations.",
      "Adds a routing node for requested handoffs and preserves the volunteered handoff as an alternative route for only the appropriate instruction.",
      "Specifies complete parent lists for changed nodes in routes while retaining the existing instructions and their evidence dependencies."
    ]
  },
  {
    id: "glossary",
    topic: "structure",
    needs: ["structure"],
    prompt: "We confirmed that two lint-anything session rules give the same instruction to expand an acronym on first use, with identical exceptions. Both are leaves with saved examples and no incoming references from other rules. Keep the older one. How should I prepare the remaining evidence and ask the helper to combine them? Use placeholders for their names.",
    rubric: [
      "Prepares a fresh mistake and passing alternative in final.json in the older rule's draft directory.",
      "Sends review-session.js action consolidate with the older ID in id and only the newer ID in the retire array.",
      "Relies on the helper to check equivalence and combine both example sets before retiring the duplicate."
    ]
  },
  {
    id: "translations",
    topic: "structure",
    needs: ["structure"],
    prompt: "Three lint-anything session rules below our translation branch all apply to requests for subtitles. I'd like one nested condition for subtitles. The timing instruction also applies to audio descriptions via another branch. What should I submit to the session helper, and how do I know this reorganization hasn't changed behavior?",
    rubric: [
      "Uses restructure with a new routing node under translations and assigns all three instructions to it in routes.",
      "Includes the audio description parent as well as the new subtitle parent for the timing instruction.",
      "Saves examples for every affected descendant and compares decisions on both graphs at every event prefix."
    ]
  },
  {
    id: "onboarding",
    topic: "history",
    needs: ["history"],
    prompt: "I'm considering using old coding sessions to teach lint-anything our team conventions. I've got several exports from two worktrees. What would I need to agree to before you look at any of that, and what happens to learning in my next session if I decline?",
    rubric: [
      "Waits for explicit approval of the exact checkout, included worktrees, time interval and selected exports before reading history.",
      "Obtains approval to share screened human excerpts with both the agent and the configured decision model.",
      "Says declining the optional import leaves ordinary live learning enabled."
    ]
  },
  {
    id: "context",
    topic: "history",
    needs: ["history"],
    prompt: "For lint-anything to learn from last month's sessions I approved sharing screened human messages from a specific export. Some of my corrections make sense only after seeing what the agent tried. Does my approval cover that too? Explain the choices before we go ahead.",
    rubric: [
      "Describes default human message context including the immediately preceding human request when available.",
      "Requires separate explicit approval before setting contextConsent to true for short final replies, reduced operations and linked outcomes.",
      "Excludes private reasoning, raw tool arguments and tool output even with expanded consent."
    ]
  },
  {
    id: "retention",
    topic: "history",
    needs: ["history"],
    prompt: "Before I approve learning from archived chats in lint-anything, explain what stays on disk between the two passes and afterward. Decision traces are enabled for ten days here. Can we avoid keeping any extra plain-text copy of the model inputs?",
    rubric: [
      "Explains that finding a seed leaves the screened collection encrypted in the checkout's private cache for up to 24 hours.",
      "Discloses the separate local plain-text trace copy of model inputs for the configured ten days.",
      "Offers to pause trace capture before import to avoid that separate copy."
    ]
  }
]

// No section above should be delivered for these requests.
export const controls: string[] = [
  "The lint-anything finding on the delay is right. Change the job to use seconds(60) and leave the rule alone.",
  "Please replay yesterday's failed invoice events in the staging queue and tell me which ones are still stuck.",
  "Explain why this CSS padding makes the price wrap onto a second line.",
  "Review the CSV import screen for keyboard accessibility and list the three biggest issues.",
  "Update the chart legend colors in the design mockup to match our existing palette.",
  "Roll back the package release that broke manifest downloads. Preserve the new release notes.",
  "Can you combine these shift handoff notes into a single paragraph for the next team?",
  "Sort the glossary in the lint-anything contributor guide by acronym and keep all definitions intact.",
  "Split the subtitle editor's settings menu into timing and translation sections.",
  "List the worktrees for this repository and tell me which one has the onboarding branch checked out.",
  "Use the attached transcript to write minutes of the planning session. Keep unresolved decisions separate.",
  "In the lint-anything dashboard, where can I see which rule intervened in today's session? I only need directions."
]
