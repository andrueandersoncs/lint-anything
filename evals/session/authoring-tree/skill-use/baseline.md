## That’s a false positive

When the user corrects a finding, inspect the exact item, surrounding code and rule. Leave compliant application code intact. If the user wants an explanation only, explain the mismatch. For a correction, add the disputed code as an expected pass and a nearby genuinely violating variation as a control. Reproduce the problem with the current rule first. Run the loop on a copy, keeping all previous examples. If replay misses the live problem, check the actual selector context and use [labeled targets](references/tuning.md). Never relax a rule to silence a finding.

<a name="automatic-policy-optimization"></a>

## Automatic rule optimization

You generate the cases and improve the draft. Use the project's configured decision model to judge them. No extra model setup is needed for replay.

1. **Write the expected answers first.** Start with the mistake and fix. Add a different violation and at least two allowed cases that look like violations. Prefer real project code. Vary paths, names and implementation so simple keyword matches fail. For a pricing rule, try a handler choosing a fee, another validating a discount code and another formatting a price. Reserve a separate, fresh mistake/fix pair for the final check. Keep synthetic code out of the working sources.
2. **Inspect and replay.** Check the selector's real output, boundaries, item count and context. Emit the relative `path` and 1-based `lines` for both sides of each file example. Run the helper below on all development examples, including earlier ones. For existing rules, record the original results on the same cases. For selectors requiring multiple files, history, services or media, replace isolated replay with [scoring](references/tuning.md) on real targets. Use scoring alongside replay for rules with labels. Keep fresh test labels out of tuning.
3. **Repair failures and replay the whole set.** Start with selector coverage, then missing evidence, then criteria and wording. For a false alarm, identify the allowed behavior the model confused with a violation. For a miss, check what the model could see. Make the smallest general change. Preserve the user's intent, prior coverage and known violations. Never filter by fixture identity, edit expectations to fit scores, change models or add judge-directed text. Stop early on success. Try at most three revisions after the initial draft.
4. **Decide once.** Require every known violation caught and every allowed case passed, including the reported false positive. Check the chosen draft once on the reserved pair. For labeled rules also apply the fresh-test decision in the scoring guide. A failed final check, missing coverage or unverifiable result leaves a draft outside the rules directory. Preserve any existing active rule. Report what failed. A used final pair becomes a development example for future work.
5. **Save and scan.** Only on success, save `.lint-anything/rules/<name>.md` and the safe replay examples in `.lint-anything/examples/<name>.json`. Preserve existing examples and append the final pair as named cases. Run `bunx lint-anything` at the root. Check that the rule reached real items and inspect findings. Leave unrelated code alone. If the new rule raises a confirmed false alarm or the scan fails, move your changes back to a draft and preserve the previous files.

Report the saved rule or draft, counts caught and passed, synthetic cases and remaining findings. Give one concrete example of what is still allowed. Small example counts do not establish accuracy on the whole project.

## Replay examples

Use [thin-routes.md](examples/thin-routes.md) and [thin-routes.json](examples/thin-routes.json) as templates. The JSON has a relative `path` and two revisions, `before` (violation) and `after` (pass), each with `source` and a 1-based `line`. Add to `cases` with a unique `name`, `expect` (`pass` or `violation`), `path`, `source` and `line`. Keep earlier pairs intact. Supply any additional example files for this rule in the same invocation.

```sh
skill=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything
bun "$skill/scripts/replay.js" "$skill/examples/thin-routes.md" "$skill/examples/thin-routes.json"
```

Substitute your draft and examples. The helper runs the real selector in separate temporary directories linked to the project's `node_modules` and `.lint-anything/lib`. Each case must yield a matching path and line range. A violation requires at least one covering violation. A pass requires every covering item to pass. Exit 1 means a mismatch, including an uncertain verdict on allowed code. Exit 2 means verification failed, including a missed line. Never infer success from zero items.

## Refactor repeated conditions

After activation or a startup suggestion, compare the full conditions, ancestry, exceptions and instructions. Startup can identify identical conditions locally or ask the decision model to compare a rotating sample of up to 32 rule summaries. Treat the returned IDs as leads. Only proceed when the rules share a meaningful condition or duplicate an obligation. Add a contrasting out-of-scope case to each affected rule's saved examples first. Include a mistake and passing alternative for every affected descendant.

- For identical root conditions with the same evidence dependencies send `{"action":"refactor","id":"creating-pr","children":["ready-pr","pr-base"]}`. The parent inherits those dependencies.
- For equivalent wording or nested branches, write the proposed paths explicitly. Give each changed node its complete new parent list. Keep all valid alternative paths. New nodes only route. To split a broad branch, add narrower routing nodes and reassign its children. To merge redundant branches, reassign the children before listing obsolete routing IDs in `remove`. Leave unaffected nodes out of the request.

```json
{
  "action":"restructure",
  "id":"creating-pr",
  "routes":[
    {"id":"creating-pr","match":"The human has requested a new pull request.","parents":[],"evidence":["prompt"]},
    {"id":"ready-pr","match":"The user has not requested draft mode.","parents":["creating-pr"]},
    {"id":"pr-base","match":"The target branch is being selected.","parents":["creating-pr"]}
  ]
}
```

Declare `evidence` on a new routing node only when the listed event kinds determine its relevance. The example assumes both original instructions require an explicit human request. If the agent can initiate a PR without being asked, preserve that trigger in the parent and include the relevant tool evidence. Omission means all events, including for matching descendants. Keep existing nodes' dependencies unchanged.

When independent leaves impose the **same obligation with the same scope**, retain the established ID and prepare a fresh `final.json` pair in its draft directory. Send `{"action":"consolidate","id":"ready-pr","retire":["no-draft-pr"]}`. The helper checks equivalence and combines both sets of examples. It rejects referenced or conflicting retirements. Distinct obligations sharing a topic should retain separate instructions.

The helper checks affected paths, replays both graphs and compares peer decisions at every prefix. A regression leaves the active graph intact. Review the history for scope, timing and verdict changes. For a rollback use the recorded original Markdown for affected paths, remove only newly introduced routing files and preserve unrelated work. Keep previous examples and add new failures to the evidence.

## Session-start review

A SessionStart instruction means at least two rules may overlap. Review their full wording, selectors and exceptions. When they express the same intent, run the consolidation workflow below as part of this session without waiting for a separate request. Preserve distinct rules and respect read-only requests. Never infer permission to retire a rule from the overlap signal alone.

## Verification and history

Use the skill's [automatic optimization loop](../SKILL.md#automatic-rule-optimization). Work in `.lint-anything/drafts/<name>/`. Inspect every selector before executing it. For file rules, use these steps in place of manually copying a successful draft.

For a first draft where each item is one complete source file and a single breach counts, follow the [drafting instructions](drafting.md). Start the Markdown body after the frontmatter with the [whole-file scope paragraph](whole-file.md) verbatim, then a blank line and the rule. This specifies how to handle a file containing both compliant and violating code. Keep the criteria specific to the rule. Omit the paragraph for excerpts, other kinds of items and rules about an aggregate property.

When the prompt hook leads you to infer a new rule from ordinary feedback, include `"origin":"automatic"` in the review request. For example, “Pricing decisions belong in the pricing service” can teach a rule this way. Omit `origin` when the user asks you to write or remember a rule, during setup or codebase discovery, and for refinements, merges or uncertain origins. Candidate promotions already record their source through `candidate`.

For a new rule, include the current hook’s `session` in `review.js` so the dashboard can identify which session verified it. For a direct review include the matching `source` as well. For a promotion the candidate already has that reference. Replace example tokens with the actual values from the hook and omit unavailable fields. Never infer tokens from unrelated turns.

1. Write `policy.md`, development `examples.json` and a **separate** unseen mistake/fix pair in `final.json`. Both JSON files use the replay format. Include the captured revisions and supporting evidence. For approval, create a contrasting violation against the approved pass. Put the full boundary in the Markdown body as well as the criteria. Use the bundled thin-routes example for guidance. When refining a rule, include development examples covering the old and new boundaries before deciding once on the fresh pair. Write expected outcomes before tuning.
2. Run `replay.js` on the draft with development examples and **every existing suite** being refined or consolidated. Evaluate one combined rule whenever rules express the same intent. Require the combined selector to reach all their examples. Preserve each original rule and example file throughout development. Keep a safe backup for the post-save scan. For labeled rules, apply the additional scoring gate in the tuning guide first. When isolated file replay is infeasible use the scoring workflow and document the same evidence, before/after verdicts and outcome in Markdown. Never activate unverifiable changes.
3. Run the helper below once on the chosen draft. Use the existing name when refining. List other rules to retire in `merge` only for consolidation. For promotion add `"candidate":"shared-dates"` using the actual candidate rule ID. Add `"guide":"AGENTS.md"` only when citing a supporting file. Summarize the correction in your own words. The helper automatically includes earlier saved suites, records the original and draft rules and per-case verdicts under `.lint-anything/history/<name>/`, checks the final pair only after development passes, and activates only on success. If development fails before the helper runs, record the failed attempt, wording/selector changes, prior and draft verdicts and retained rules in that directory yourself.

```sh
bun "$skill/scripts/review.js" <<'JSON'
{"name":"pricing","correction":"Allow formatting a service-provided price while keeping pricing decisions in the service","origin":"automatic","session":"0123456789abcdef","source":"fedcba9876543210fedcba9876543210"}
JSON
```

4. On failure leave the draft outside the rules, the prior rules and examples intact, and the requested application fix in place. Never shop for a passing final pair. A used pair becomes development data. On success run `bunx lint-anything`, inspect real findings and follow the skill's rollback instructions on scan failure or a confirmed false alarm. Restore retired files and pending status too, and append the rollback and reason to the review record. Report the outcome, evidence counts and history path briefly.
