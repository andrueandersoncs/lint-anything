<a name="testing-and-tuning-a-policy"></a>

## Testing and tuning a rule

For ordinary file corrections, start with [automatic rule optimization](../../README.md#how-the-agent-verifies-a-rule). Use this guide for a rule with existing labels, a broader measurement, or a selector that needs real project context. Apply the same bounded revision loop. For a new rule, keep the Markdown outside the rules directory and pass its path as the second argument to `score.js` throughout. The helper scores the draft alone when no active rule exists.

Tune against labeled code, not against findings you happen to see. A rule tuned until it fits the cases you looked at gets worse on the ones you didn't: on the evals, one rule's selector improved on the tuning half and lost 0.06 AUROC on the held-out half.

1. **Inspect the selector** before running it. It executes shell commands. From the project root, inspect the items it emits and check for sensitive text or missing coverage. The following commands use the example rule [thin-routes](../examples/thin-routes.md). Substitute your rule name and use the draft path for a new rule.
   ```sh
   sh -c "$(bun -e 'const [, fm] = (await Bun.file(process.argv[1]).text()).match(/^---\r?\n(.*?)\r?\n---/s); console.log(Bun.YAML.parse(fm).select)' .lint-anything/rules/thin-routes.md)" < /dev/null | head
   ```
   The `< /dev/null` matters: without it, `rg` and similar tools search stdin instead of the directory. Count the items with `| wc -l`.
2. **Label dev files** in `.lint-anything/labels/<name>.jsonl` (the rule's name, subdirectories included), with `"split": "dev"`. Commit it with the rule. Label no test files yet: they are labeled for a decision (step 6). See "Labels" below.
3. **Score** the rule from the project root with the installed helper. Substitute the rule name and the optional draft path.
   ```sh
   bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/score.js thin-routes
   ```
   It runs the selector, judges only the items in labeled files (answers share the CLI's cache), and prints per split: labels, violations reached by some item, AUROC with a 95% interval, caught, surfaced, false alarms, and ambiguous files given `review`. Then it lists the **dev** files the rule gets wrong and the labeled violations no item contains. Test files are summarized but never listed: they are held out.
4. **Fix reach first.** Check “violations reached” and “compliant targets selected” on both sides of a comparison. A target with no items scores zero and cannot verify a pass. Inspect the actual selected items and confirm the relevant lines were judged, including reported false positives. Keep the active rule unchanged during tuning. Create fresh test labels only after choosing one draft.
5. **Change a copy and compare on dev.** For an existing rule, edit a candidate copy outside the rules directory and score both versions. For a new rule, edit the draft directly and run only the scoring command.
   ```sh
   mkdir -p .lint-anything/drafts/thin-routes
   cp -i .lint-anything/rules/thin-routes.md .lint-anything/drafts/thin-routes/policy.md
   # Edit and review the draft before running its selector.
   bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/score.js thin-routes .lint-anything/drafts/thin-routes/policy.md
   ```
   With an existing rule the comparison gives candidate − current per split with paired 95% intervals. Choose on dev. For automatic optimization, stop after at most three revisions.
6. **Decide once, on freshly labeled test files.** When you have the candidate you would adopt, label files never labeled for this rule, with `"split": "test"`, and score the candidate against the current rule once. Adopt it only if test improves outside noise (the interval excludes 0) and nothing on test gets worse outside noise. For learned rules, follow the [review and activation steps](learning.md#verification-and-history) to preserve the saved examples and history. For a new rule, the decision is whether its test numbers are good enough to rely on it.
7. **A test split that has decided is spent.** Whatever you decided, change those files' `split` to `dev`: they become tuning data, and the next decision gets newly labeled test files. Never score a second candidate against test files that have already decided, and never go looking for a candidate that passes them. On the evals, checking candidate after candidate against one test split adopted a candidate no better than the current rule in 23% of tuning runs within ten candidates (10 violating and 10 clean test files; 34% with 20 + 20). The adopted candidate's gain on those test files, +0.16 AUROC, was −0.005 on fresh files. Picking on dev and deciding once stayed at 2–7%. Labels the project already has with `"split": "test"` that candidates have been compared on are spent too.
8. Intervals are wide with few labels. With fewer than about 10 violating and 10 clean files per split, most differences are within noise: label more instead of reading meaning into decimals. More test files don't make a reused test split safe: narrower intervals let noise pass more often.

### Labels

One JSON object per line, one per labeled file:

```jsonl
{"path": "src/orders/export.ts", "label": "violates", "lines": [[41, 58]], "split": "dev", "note": "flag parameter `dryRun` switches behavior"}
{"path": "src/orders/quota.ts", "label": "complies", "split": "test"}
{"path": "src/legacy/sync.ts", "label": "ambiguous", "split": "dev", "note": "models split; user: depends on whether retries count"}
{"item": "9acebc18", "label": "violates", "split": "test", "note": "for items without a path (commits): their id"}
```

- `label` is `violates`, `complies`, or `ambiguous`. A violating file gives `lines`: the 1-based inclusive range of each violation in it. An item of that file counts as a violation when its lines overlap one of the ranges, and as clean otherwise; so labels stay valid when the selector changes.
- The scoring helper uses the highest item score for a file. A file with no items scores zero. The [CLI](running.md#output) reports individual findings.
- `split` is `dev` (tune on it) or `test` (labeled fresh for one decision, then changed to `dev`). For a decision, label at least about 10 violating and 10 clean test files.
- Label real code the selector covers: a sample of files, plus files you know violate. Planted violations (code edited to break the rule) are easier to catch than real ones; use them only to check reach, and say so in `note`.

**How to label.** Label each file independently with **two or three different models** (for example subagents running models from different families), each given the rule and the file and asked for a label and the violating line ranges.
- Where they agree, record the label.
- Where they disagree, or any of them calls it ambiguous, **ask the user** about that file, showing the rule, the code, and each model's reasoning. Record what the user decides; if the user says reasonable reviewers could disagree, record `ambiguous`. Ambiguous files are left out of AUROC and counted as right when they land in `review`.
- One model alone labels with its own reading of the rule, and tuning against those labels only makes the rule agree with that reading.

The lint-anything repository has worked examples: 21 rules in `evals/corpus/policies/` and the source of the bundled `dist/scripts/select.js` helpers in `evals/steps/`. Its evals score them the same way, against a labeled corpus. `$EVAL_STEPS` exists only inside those evals; in real projects use `dist/scripts/select.js` (or copy it into `.lint-anything/lib/`).

<a name="quick-checklist-for-a-tuned-policy"></a>

## Quick checklist for a tuned rule

- [ ] The file is in `.lint-anything/rules/`, ends in `.md`, and has a descriptive name (it is printed on every finding).
- [ ] `select: |` is a block literal and the selector runs by hand from the project root with `< /dev/null`; its item count is plausible and it reaches the known violations.
- [ ] The selector can't fail silently (no unguarded failure early in a pipe) and doesn't stop the run when nothing matches.
- [ ] `criteria.true` describes a **violation**, specifically. `criteria.false` covers compliant items **and** items the rule doesn't govern.
- [ ] The body holds only what the model should read: a one-line framing, then `Rule:` and a precise rule with exemptions.
- [ ] Facts are computed in the selector, not left for the model to derive.
- [ ] `.lint-anything/labels/<name>.jsonl` labels files (labels from two or three models, disagreements settled by the user), and `score.js` reaches every labeled violation.
- [ ] Each change was picked on dev and decided once on freshly labeled test files, which then moved to dev.
