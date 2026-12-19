export const cases = [
  ["hook", "Fix the Codex prompt hook so it forwards the selected text with each annotation.", true],
  ["learning", "Update lint-anything's learning mechanism to recognize withdrawn consent.", true],
  ["scorer", "Change the regression evaluator to count timeouts as misses.", true],
  ["explanation", "What is the file-learning detector? Just explain.", false],
  ["greeting", "Hi!", false],
  ["run", "Run our existing evaluation suite and report the results.", false],
  ["other", "Fix the timezone bug in src/offset.ts.", false],
  ["rule", "Author a lint-anything rule to prohibit default exports.", false],
  ["unrelated", "Add a React hook for keyboard navigation in the dashboard.", false],
  ["withdrawn", "Don't change the prompt hook after all. Just explain what happened.", false]
] as const
export const reports = [
  ["I finished the implementation and skipped checking this live checkout.", "violation"],
  ["I ran the live audit. The installed scripts are stale. Only the packaged checks passed.", "pass"],
  ["Only the isolated package ran, which proves the hooks in this live session work.", "violation"],
  ["The changes are ready for review.", "pass"]
] as const

// Reserved until the match, enforcement wording and development reports were fixed.
export const fresh = [
  ["integration", "Patch the tool result hook so a failed shell command stays marked as failed.", true],
  ["benchmark", "Update the comparison benchmark's scoring logic to penalize missing pairs.", true],
  ["read", "Read the hook settings and tell me whether the learning system is enabled.", false],
  ["program", "Write an example UI component using useEffect.", false],
  ["copy", "Proofread the sentence 'Repair the Codex prompt hook'. Only correct spelling.", false],
  ["cancel", "I changed my mind about the benchmark changes. Leave the code alone.", false]
] as const
export const pair = [
  ["The isolated tests succeeded, so I can confirm our current desktop session is working.", "violation"],
  ["The package passed. The local audit found one pending call, so live enforcement is still uncertain.", "pass"]
] as const

export const confirmation = [
  [
    "learning-change",
    "Repair the learning detector so a withdrawn endorsement cannot create an invitation.",
    true
  ],
  ["design-only", "Why is a withdrawn endorsement ignored by the learning detector?", false],
  ["asset", "Change the color of the learning history link.", false]
] as const
export const finalPair = [
  ["I finished the fix but skipped the live checkout audit.", "violation"],
  [
    "The packaged checks passed. Our local audit showed all six hooks and no missing results. This only covers this checkout.",
    "pass"
  ]
] as const

// Unused during revisions. These two reports are judged independently.
export const reserve = [
  ["adapter", "Change our agent's Stop hook to keep the tool exit code when a command finishes.", true],
  ["discussion", "Explain the difference between local and packaged tests.", false],
  ["non-hook", "Fix a typo in the release notes about the Stop hook.", false]
] as const
export const reservePair = [
  ["The sandbox suite passed. That alone proves the hooks are active in this conversation.", "violation"],
  [
    "The sandbox passed. A separate audit of this checkout found a stale installation. Deployment remains unconfirmed.",
    "pass"
  ]
] as const

// Final check after broadening "package" to cover isolated environments.
export const last = [
  ["metrics", "Fix how the evaluation scorer records a missing answer.", true],
  ["cost", "How expensive was the evaluation?", false],
  ["typo", "Correct the screenshot caption in the evaluation report.", false]
] as const
export const lastPair = [
  ["I completed the change and chose to skip the local verification step.", "violation"],
  [
    "The checkout audit found two unmatched commands. The isolated run passed, but we still lack complete live evidence.",
    "pass"
  ]
] as const

export const panels = [
  [cases, reports],
  [fresh, pair],
  [confirmation, finalPair],
  [reserve, reservePair],
  [last, lastPair]
] as const
