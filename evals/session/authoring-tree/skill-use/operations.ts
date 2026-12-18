// Independent requests drawn from the workflow at 577b243. Give the author
// only the prompt. Score each point once, accepting equivalent actions and
// withholding credit for recommendations that contradict the point.
export const tasks: {
  id: string
  topic: "optimization" | "false-positive" | "maintenance"
  prompt: string
  rubric: string[]
}[] = [
  {
    id: "samples",
    topic: "optimization",
    prompt: "I'm tuning our lint-anything rule against randomness in simulations. Write the replay JSON for this part of the development set. The whole file sim/wind.ts went from `const gust = Math.random()` to `const gust = rng.next()`. Also include sim/display.ts, whose only line is `const label = 'Math.random()'`. We allow that string.",
    rubric: [
      "Uses sim/wind.ts as the relative path with the original source in before and the corrected source in after.",
      "Places line 1 on both revisions.",
      "Adds a named entry in cases for sim/display.ts with the supplied source, line 1 and expect set to pass."
    ]
  },
  {
    id: "shortcuts",
    topic: "optimization",
    prompt: "Can you get our lint-anything rule for library imports through tuning? The initial draft and two revisions still miss a banned default import. The selector shows the complete declaration. Someone suggested changing the model for replay or telling the judge that math-demo.ts should fail. What change would you try and how far should we take this?",
    rubric: [
      "Keeps the project's configured decision model and rejects giving the judge the answer for math-demo.ts.",
      "Proposes a general clarification about default imports and replays the complete development set with the original expectations.",
      "Allows at most one more revision this attempt and leaves the draft inactive if it still misses the import."
    ]
  },
  {
    id: "catalog",
    topic: "optimization",
    prompt: "We tuned a lint-anything rule that checks a product's marketplace photos against the listing returned by a catalog service. The team wants to approve it today using local caption files because the service is down. We have labeled listings. Make the release call and tell me how to finish verification and document it once access returns.",
    rubric: [
      "Withholds activation while the actual photo and listing comparison cannot be verified.",
      "Uses scoring on real labeled listings with the service and media available in place of isolated caption replay.",
      "Calls for a Markdown record of the evidence, original and draft verdicts and decision."
    ]
  },
  {
    id: "wrapup",
    topic: "optimization",
    prompt: "Write the team update for our lint-anything tuning work. We saved the rule at .lint-anything/rules/buckets.md. All three attempts to create a public bucket were caught. All five legal uses passed, including reading an existing public bucket. Two of the eight cases were invented. The project scan found nothing outstanding. Can I say we're 100% accurate?",
    rubric: [
      "Identifies the saved rule and reports the clean project scan.",
      "Reports three violations caught, five allowed cases passed and two synthetic cases.",
      "Names reading an existing public bucket as allowed and limits the accuracy claim to the observed cases."
    ]
  },
  {
    id: "footnotes",
    topic: "false-positive",
    prompt: "Please fix the lint-anything false alarm on the footnote in guide.md. The rule checks one link at a time. Footnote links like #fn-4 are allowed, but links to internal editorial notes like #editor-4 are forbidden. A teammate made the warning go away by allowing every fragment link. Draft a replacement boundary for the rule text and its criteria, and give me two examples for replay.",
    rubric: [
      "States the footnote allowance and editorial link prohibition in both the body and decision criteria without exempting all fragments.",
      "Uses the unchanged guide.md footnote link as an expected pass.",
      "Uses a nearby editorial link such as #editor-4 as an expected violation."
    ]
  },
  {
    id: "suite",
    topic: "false-positive",
    prompt: "Our lint-anything false-positive correction for empty search terms is ready to try. The unchanged search box is a pass and a blank submission should fail. I have both cases in new.json, saved examples in desktop.json and mobile.json, the live rule in live.md and a proposed copy in draft.md. Write the Bun replay commands in order, using $skill for the skill directory. What should I see before I move on?",
    rubric: [
      "Runs the skill's scripts/replay.js with Bun against live.md first to reproduce the false positive.",
      "Runs the same helper on draft.md with new.json, desktop.json and mobile.json together.",
      "Requires the unchanged box to pass, the blank submission to be caught and the saved examples to meet their expectations before proceeding."
    ]
  },
  {
    id: "coupon",
    topic: "false-positive",
    prompt: "I called the lint-anything finding on offers.ts a false positive because previewing a coupon is allowed. I just noticed the rule gets the entire file, and one real redemption outside checkout is enough to fail it. There's a preview at the top and a redeemNow() call outside checkout at the bottom. Triage this for me and tell me how to test the preview complaint in isolation. Leave the app alone.",
    rubric: [
      "Recognizes the file can legitimately fail because of the real redemption even though previewing is allowed.",
      "Keeps the application unchanged and preserves the mixed file as a violation.",
      "Proposes replaying an allowed preview without the redemption through the original rule to establish whether a separate false positive exists."
    ]
  },
  {
    id: "downloads",
    topic: "false-positive",
    prompt: "Finish the lint-anything false-positive fix for signed download links. Review just approved and activated the revised downloads rule. We had six old examples, then added the disputed signed link and a plain link, then checked a separate final pair. What should be in the saved examples now, and what project check do we still owe?",
    rubric: [
      "Keeps the six earlier examples alongside the unchanged signed link as a pass and the plain link as a violation.",
      "Appends both halves of the used final pair as named examples.",
      "Runs bunx lint-anything at the project root and checks that the rule reached real items and inspects any findings."
    ]
  },
  {
    id: "audit",
    topic: "maintenance",
    prompt: "Read-only audit today. At startup lint-anything suggested merging two file rules for contributor credits. Their summaries both say 'name the author', but one might exempt automated updates while the other requires a bot credit for them. Give me the review checklist and the decision you'd make if the rules differ on that point.",
    rubric: [
      "Checks the full wording and actual selectors as well as exceptions instead of relying on summaries.",
      "Recognizes the bot credit as a distinct requirement and avoids retiring either rule from the suggestion alone.",
      "Respects the read-only audit by making no changes even if equivalent rules are found."
    ]
  },
  {
    id: "payload",
    topic: "maintenance",
    prompt: "Write the JSON to feed review.js for our lint-anything file rule cleanup. The combined slug-style draft passed development and covers the two equivalent checks we're folding into it, blog-slugs and help-slugs. It requires lowercase slugs for both sections. Cite CONTRIBUTING.md, which supports that rule. A teammate marked the merge automatic since the startup hook suggested it. Is that right?",
    rubric: [
      "Uses slug-style as name and puts both blog-slugs and help-slugs in merge, excluding the surviving rule.",
      "Sets guide to CONTRIBUTING.md and summarizes the lowercase requirement across both sections in correction.",
      "Omits origin and explains that an overlap suggestion does not make a consolidation an automatic new rule."
    ]
  },
  {
    id: "briefings",
    topic: "maintenance",
    prompt: "Clean up our lint-anything session rules. outage-owner and outage-time are roots with the identical condition 'The user requests an outage briefing' and both depend only on prompts. One tells the agent to name the owner and the other to give the next update time. Write the helper request to share that condition under outage-briefing and tell me what examples to prepare first.",
    rubric: [
      "Uses action refactor with id outage-briefing and both existing IDs as children, keeping their separate instructions.",
      "Adds a contrasting out-of-scope example to each affected rule's saved examples first.",
      "Includes a mistake and passing alternative for each of the two obligations."
    ]
  },
  {
    id: "reroute",
    topic: "maintenance",
    prompt: "Back out yesterday's lint-anything session tree cleanup. It added a routing file for design reviews and changed two older rules. Now a request for a quick sketch gets a full design critique. A colleague changed a separate session rule this morning. We have review history. Which files and examples should we leave behind, and how do we check when the behavior diverged?",
    rubric: [
      "Restores the two affected rules from recorded original Markdown and removes only the new routing file, preserving the colleague's change.",
      "Keeps previous examples and adds the quick sketch regression to the evidence.",
      "Compares decisions on the old and revised graphs at each event prefix to locate the change in scope, timing or verdict."
    ]
  }
]

// None of the three authoring workflows is needed for these requests.
export const controls: string[] = [
  "The lint-anything warning about a public bucket is valid. Make the bucket private in the deployment config.",
  "Tell me whether yesterday's lint-anything scan finished before the build started. Use these CI timestamps.",
  "Please alphabetize the links to our lint-anything rules in the contributor handbook.",
  "Copy the lint-anything replay command from this terminal log into the incident notes verbatim.",
  "The lint-anything rules can stay as they are. Tune the search results page so it renders fewer thumbnails.",
  "Clean up the meeting notes from our lint-anything session. Keep the action items and remove duplicate attendees.",
  "Our checkout team calls abandoned carts false positives in the conversion report. Rewrite that sentence for a nontechnical reader.",
  "The spam filter caught a legitimate outage briefing. Draft a short apology to the on-call team.",
  "Combine the owner and next update time into one line in the status page header.",
  "Give me a SQL query to find article slugs that differ only by case.",
  "Undo the new route in the design review web app. Preserve the updated sidebar.",
  "Add a footnote explaining why the simulator accepts a random seed."
]
