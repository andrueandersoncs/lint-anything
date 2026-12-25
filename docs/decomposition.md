# Decomposing lint-anything: selecting, rules, judging

These design notes began on October 26, 2026. The [library](../README.md#library) implements the first two steps. The remaining proposals, experiments and approval boundaries below record that design period. See [the manual](manual/policies.md) for current rule authoring.

## Where the seams are today

Most of the seams already exist:

- The JSONL item contract (`src/item.ts`) separates selecting from judging.
- `DecisionModel` (formerly `Clef`) is an Effect service, and evals already stub it (`evals/shared.ts`).

One thing is still coupled: the `Policy` type (`src/policy.ts`) bundles selector, rule, and cut-offs.

The shared [decision model service](../src/decision-model.ts) accepts questions independent of the caller.

- `DecisionModel.ask(source, state, questions)` takes questions with instructions, optional criteria and optional media. Each result contains a probability or an unanswered reason (`RequestTooLarge` or `Declined`).
- `source` only keys `stats` (the CLI passes the rule name).
- `planRequests(state, questions)` replaces `planItemRequests(policy, items)`.
- The rule-to-question mapping is `itemQuestion(policy, item)` in `src/lint.ts`, with state `policy.body`.
- At the original extraction, plans for all 21 corpus rules matched the previous request bodies and cache keys. Later provider changes can change those keys.

This diagram covers file and data rules. For [session matching](design-model.md#how-a-match-leads-to-another-match), each question asks about one scenario on the current event. The graph supplies context by controlling which questions are reached. File rules use their own criteria and selected items.

```mermaid
flowchart LR
  P[Rule .md] -->|select| S[sh -c selector]
  S -->|JSONL Item id/text/path/lines| Q[question = item.text + criteria]
  P -->|body, criteria| Q
  Q -->|packed ≤64, ≤64KB| C[decision model + SQLite cache]
  C -->|p violates| V[verdictOf 0.5/0.65]
  V --> O[stdout findings]
```

| Stage | Contract | Where it lives now |
| --- | --- | --- |
| Select | `() → Item[]` | `src/select.ts`, `src/item.ts` |
| Rule | `{body, criteria}` + `Item → Question` | `src/lint.ts` (`itemQuestion`) |
| Judge | `(source, state, Question[]) → p[]` | `DecisionModel.ask`, `planRequests` (`src/decision-model.ts`) |
| Decide | `p → Verdict` | `src/lint.ts` (`verdictOf`) |
| Report | `Finding[] →` text | `index.ts` |

The [lint stages](../src/lint.ts) map policies to these questions and answers back to findings.

## Seam 1: selectors apart from rules

Shape: a library of named selectors (functions, tests, error handlers, commits, PRs), each emitting items, with rules referencing them.

Some of this works today by convention:

- `select: sh .lint-anything/lib/functions.sh`.
- Identical commands already run once per lint run (`evals/shared.ts`: 6 runs → 1).

What's missing is metadata: what kind of unit a selector emits, and which rules use it.

Unlocks:

- **Cross-language rules.** One rule ("no flag parameters") with a TS, Go, and Python selector each.
- **Selectors as a product.** "Semantic units plus computed facts" is useful beyond linting: picking review targets, chunking for RAG or embeddings, finding test gaps. `evals/steps/` (`functions.ts`, `blame.ts`, `duplicates.ts`, `present.ts`) already is that library, hidden in evals.
- **Coverage view.** A rules × selectors matrix shows which units no rule covers, and which rules can't reach where their violations happen.

Measured risk: a selector belongs to its rule.

- Reworded rules sent through selectors built for the polished wording lost 0.03–0.05 AUROC.
- Those selectors also reached fewer gold ranges (87–95% vs 98%). See README, "Rule wording".

So share a selector only for the unit cut (the function, the test). Keep per-rule facts (`--flags`, call sites, age in days) with the rule. Those facts carry the accuracy: 76% → 99% in `evals/history.ts`.

## Seam 2: rules apart from the judge

Shape: a `Judge` interface, `(state, questions) → probabilities`. Clef is one backend; others could be a deterministic judge, another LLM, or a human.

Done for decision models (2026-11-10): the `DecisionModel` service asks any decision model, not just Clef.

- A `Target` is a model, the wire format its endpoint speaks, its URL, and its key. There are three formats: System One (`state` + `noul` questions keyed by id, which Clef, Jev, LiteLLM, and LLM Gateway speak; Workers AI's `result` envelope is unwrapped), OpenAI Decisions (`input` + `predicate` questions, with criteria folded into each question's instructions, and refusals as `Declined`), and Gemini Decisions (added 2026-11-11; `input` + `noul` questions keyed by id with `true_description` / `false_description` criteria, the key in `x-goog-api-key`, picked by the endpoint's host, `generativelanguage.googleapis.com`; a request its safety filters block declines every question in it).
- The user approved the configuration surface: optional `LINT_ANYTHING_ENDPOINT`, `LINT_ANYTHING_MODEL`, and `LINT_ANYTHING_API_KEY`. With none set, a run is Clef on Workers AI with byte-identical request bodies, cache keys, stdout, and `--debug` output. `--debug` shows `-` as the cost of a model whose price isn't known (also approved).
- Packing limits (64 questions, 64,000 bytes) and cut-offs are the same for every model. The answer cache keys by model, and by endpoint URL for an endpoint model. The evals use the same configuration, so `evals/run.ts` can score another model on the corpus; other models' scores go to `results/<scope>.model-<name>/`.

Unlocks:

- **Mechanical rules: no separate judge (rejected 2026-10-26).** The selector already covers this. It drops items it knows pass, and writes computed facts into the text of the rest, so Clef's judgment of them is near-certain and cached after the first run. Control rules already score item AUROC 1.0 this way.
- **Explanations: rejected (2026-10-26).** A second LLM writing a reason for each non-passing finding would only move LLM cost into the tool. The consumer is a coding agent that is itself an LLM and reads the item to fix it anyway. Findings keep `criteria.true` as their reason.
- **Comparing judges.** On November 10, 2026, only Clef and Clef-flash had been scored on the same 10,623 cases. See [the evaluation results](../README.md#evals) for subsequent work.
- **Cascades.** An early routing pre-filter failed (commit `a4caa7c`, more false alarms and fewer violations caught). The [current configuration](../README.md#choosing-a-decision-model) supports sending uncertain cases to a second model.
- **A general batched yes/no classifier.** The packer, the content-addressed SQLite cache, retries, and sorted packing for stable answers make a generic way to ask N yes/no questions under shared context. Uses beyond lint: issue triage, routing PRs to reviewers, labeling commits or changelogs, data labeling.

## Seam 3: deciding apart from judging

`verdictOf` is a pure function over probabilities. As a separate layer:

- Removed (2026-11-10): `limit`, which counted violating items per file or per run against a maximum, as unnecessary. `evals/counts.ts` went with it; both are in the git history.
- Probabilities stay comparable across judges, so calibration can be checked per backend.
- Per-rule cut-offs were measured and rejected (surfaced violations 72% → 52%, `evals/cutoffs.ts`). This layer should not become per-rule tuning.

## Components with standalone value

| Component | Standalone use |
| --- | --- |
| `evals/corpus` (623 files, 10,623 labeled cases, two-model labeling protocol) | Public benchmark for semantic code rules; scores any judge or rule wording |
| `evals/mine.ts` (violations mined from PR review comments) | **Finding rules from review history:** mine a repo's review comments for rules the team already enforces informally, then draft rules |
| `evals/steps/*` | The selector library (Seam 1) |
| `evals/sample.ts`, `evals/wordings.ts` | A tuning loop for any rule an agent writes, not just this corpus. Built 2026-10-27: see "Rule tuning loop" |
| Answer cache + packer (`src/decision-model.ts`) | The batched yes/no classifier (Seam 2) |

<a name="policy-tuning-loop-built-2026-10-27"></a>

## Rule tuning loop (built 2026-10-27)

The package now bundles the [scoring helper](../score.ts) under `dist/scripts/`. In an installed project, run `bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/score.js <rule> [candidate.md]` at the project root. See [tuning against labels](manual/tuning.md).

- **Labels**: `.lint-anything/labels/<rule>.jsonl`, committed next to the rules; the CLI never reads them. Each line labels a file (`path`) or a pathless item (`item`) as `violates` (with violation line ranges), `complies`, or `ambiguous`, in split `dev` or `test`. Labels name code locations, so they survive selector changes: an item is a violation when its lines overlap a labeled range, and a file scores its highest item.
- **Who labels**: two or three different models independently; files where they disagree, or any calls ambiguous, go to the user; the user's call is recorded, and "reviewers could disagree" stays `ambiguous` (owner decision).
- **Code**: `src/score.ts` holds label parsing, item labeling, file scores, reach, every metric, and the bootstrap intervals. It is exported from the library (`scorePolicy`, `loadLabels`, metrics).
- **Script** judges only labeled targets and shares the CLI's cache. Per split it prints reach, AUROC with a 95% interval, caught, surfaced, false alarms, and ambiguous → review. A candidate gets paired deltas. The report lists development mistakes and unreached violations and summarizes the test split. Pick on development data, then decide once on freshly labeled test examples, which then move to development (`evals/RESEARCH.md`, H25).
- **Dogfooding**: the evals label, aggregate, and score the corpus with `src/score.ts`. Their judging path (cached client, request shapes, unsorted item order) stays their own, because sorting would reorder 21% of item groups and invalidate the eval cache.

## Constraints in the original design

Fine without approval:

- Internal refactors (decoupling `Clef` from `Policy`).
- Programmatic exports of the select, judge, and decide stages.
- Moving `evals/steps` into a selectors package.

Needs explicit approval first:

- New CLI flags, subcommands, output, side effects, or env vars.
- Rule format changes (a `selector:` reference, a `judge:` key).
- Changing what `reason` prints.

## Suggested order

1. Done: internal refactor. `Clef` takes questions, not `Policy`. No user-visible change; verified with `bunx tsc --noEmit` and a CLI run.
2. Done in the repo: `src/lint.ts` exports the stages, and `lint` is their composition per rule.
   - `select(policy, cwd?, runs?)`: runs the selector and sorts its items.
   - `judge(policy, items)`: ordered results from the `DecisionModel` service.
   - `decide(policy, items, answers, threshold)`: pure; one finding per item.
   - Library (2026-10-26, after briefly deciding against it): the package exports the stages as an Effect API, with `effect` as an optional peer dependency (`src/lib.ts`, `exports` in `package.json`, `dist/lib.js` + `dist/types`). The CLI bundle is unchanged and still self-contained. The SIGHUP handler moved from `src/select.ts` into `index.ts`, so importing the library installs no signal handlers. README, "Library".
3. Rejected (2026-10-26): explanations (see Seam 2), and deterministic judging, which belongs in the selector (see Seam 2). No rule-format or item-contract change.
4. Separately: finding rules from review history, as its own tool. It builds on `evals/mine.ts` and doesn't touch the lint CLI.
   - Tested before building (2026-10-26, `evals/discover.ts`, `evals/RESEARCH.md` H23). Twelve repos, their latest ~400 human review comments each, against 1,001 code norms from their own docs.
   - Of the documented norms reviewers invoked in that window, 38% came back as a theme (20% in each repo's top 20).
   - 59% of themes share no norm. About 2.5 real undocumented norms per repo were raised by two or more reviewers.
   - Clef's keep step is not where norms are lost (78% of the relevant comments kept); clustering raw comment prose is.
   - Not worth building as tested. Next test if pursued: abstract each kept comment into a one-line rule before clustering.

## Stages as processes (not pursued)

Recorded when the plan was "a tool, not a library"; superseded by the library, kept as an option.

The unit of composition is a process speaking JSONL, not a TypeScript function. Selectors already work this way: any shell pipeline that prints items. The same shape could apply to the other stages, without flags, because every line carries what that stage needs:

| Stage as a process | stdin (JSONL) | stdout (JSONL) |
| --- | --- | --- |
| select | (none; the user's pipeline) | `{id, text, path?, lines?}` |
| ask (judge) | `{id, state, instructions, criteria}` | `{id, p}` or `{id, error}`; batched, packed, cached as today |
| decide | `{id, p, path?, lines?, criteria}` + cut-offs | findings |

An `ask` process makes Clef's batched, cached yes/no judgment usable from any pipeline: triage, commit checks, data labeling. `lint-anything` stays the one fixed command that composes all three from rule files.

The original proposal also considered shipping selectors as shell scripts. The 0.14.0 package includes executable helpers and starter rules. It ships no skill bundle.

New commands or bins are CLI surface: none ships without explicit approval of its name and line formats.
