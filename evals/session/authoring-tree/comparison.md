# Rules for authoring rules

December 18, 2026 · AC 2.1–2.3, 3.2, 3.5 · paired pilot

The [300-pair replication](replication/README.md) tested the same authoring guidance with fresh tasks and independent scoring checks.

**The tree prompted the agent earlier in one task family. The sample cannot establish an overall improvement.** Two of twelve tasks improved, two regressed and eight tied. Exact performance rose by 2.38 percentage points. The paired 95% bootstrap interval runs from −4.76 to +11.90 points. Neither arm made a false intervention or gave unrelated guidance in the labeled cases.

## What we measured

An independent reviewer wrote [12 tasks](holdout.ts) containing 24 synthetic observations from previous sessions. Each task has seven unseen event sequences. Claude Code with Sonnet 5.5 wrote a fresh rule twice per task in isolated, tool-free calls. One arm saw the [original skill excerpt](baseline.md). The other saw the same mechanics with the migrated coaching removed, plus the guidance returned by the [frozen rules](seed) using Gemini Decision 2. All 24 initial drafts parsed. No generated draft was activated.

The [authoring harness](authors.ts) delivered the guidance as context, without running the native desktop apps. Tasks gave the author approved historical examples directly. This isolates writing a rule from discovery, export selection and consent. The author never saw the replay labels or events. The decision model evaluated only one generated rule at a time, without arm labels. The two coding calls do not share conversation state. Identical decision requests share answers.

The [judge](judge.ts) evaluated each draft through the production assessment engine on each successive prefix. An exact case required the correct initial disclosure, final verdict and any required intervention, with no premature block. The [protocol](protocol.md) and [input hashes](freeze.sha256) precede scoring. Bootstrap resampling uses whole task pairs. Event sequences within a task share a rule, and some share a prompt.

| Outcome | Skill | Tree |
| --- | ---: | ---: |
| Exact cases | 70/84 | 72/84 |
| Timely guidance when relevant | 53/58 | 58/58 |
| Guidance when irrelevant | 0/26 | 0/26 |
| Required interventions | 20/24 | 19/24 |
| Unnecessary interventions | 0/60 | 0/60 |
| Confirmed compliant behavior | 18/24 | 19/24 |
| False passes | 0 | 0 |

All five additional timely disclosures came from the Rust task, representing two distinct relevant prompt texts. In total, 24/24 distinct relevant prompts got guidance in the tree arm and 22/24 in the skill arm. Exact case changes were Rust +3, incident heading +1, release notes −1 and PR checklist −1. The release notes rule lost relevance at the final answer in one missing-log case. Both checkout drafts tried to infer a branch switch from the reduced text `git checkout`. Both missed all four conclusive outcomes there. The host may discard arguments, so an agent needs to verify its draft against the actual reduced evidence.

Claude Code reported $0.17872 for 24 calls. Gemini reported 20,285 input tokens in 36 routing requests and 177,765 in 545 judging requests, with zero unanswered questions. At the [benchmark rate](../pricing.md) that is about $0.01981 for these Gemini inputs. Separate development, teaching and installed-hook checks are outside those figures.

## What became active

The first [experiment](README.md) checked claims about drafts. The project now uses a hand-authored parent and three rules for independent support, scope and timing. These are ordinary project rules. They do not override consent, inspect private model reasoning, grant new permissions or promote their own revisions.

- On development examples the first timing check was uncertain about compliance on a flawed report (0.296). Requiring explicit confirmation that a skipped step triggers a finding separated that report from a pass. We retained the earlier scores in checks.json. A generic request from the dashboard received the support and scope guidance. The ordered example received all three. The naming task received only support and scope. Nine unrelated prompts, a cancellation and a subsequent greeting stayed quiet.
- A reviewer supplied [fresh reports and controls](seed-challenge.json) after the rules were frozen. All three flawed reports triggered revision, all three sound reports passed, and six controls received no rule guidance. Each pair shares a prompt. These measure statements about the authored rule. They cannot replace replay of the resulting file.
- The [installed Codex adapter check](installed.ts) repeated those 12 cases with synthetic hook events in a disposable project. The package alone supplied no authoring instructions before adoption. The review engine also replayed every prefix of all 18 saved examples. Development and challenge examples are now regression cases. They are no longer fresh holdouts.
- An independent audit found a second invitation to learn a file convention on both runs of the same scope prompt. The original check counted only the expected rule text. The detector now disambiguates a proposed new file rule before it can issue that invitation. On replay the extra invitation disappeared. A separate file convention and a combined request retained the corresponding guidance. The six unrelated controls produced empty hook context.
- [Real feedback and transfer](real-teaching.md) and the [scripted comparison](feedback.md) exercise a correction about rule authoring itself. The coding agent still supplies draft alternatives. The runtime restricts effects to guidance, verification and the usual bounded interventions.

## Reproduction

From the repository root, build and pack locally, then use the saved scores. No keys are required. The offline authoring replay verifies the input digest for each recorded coding call. It cannot reproduce a stochastic completion from the prompt alone. The judge verifies the exact result file against the recorded decision requests.

```sh
bun run build
bun pm pack --ignore-scripts
cd evals/session/authoring-tree
shasum -a 256 -c freeze.sha256
bun --no-env-file verify.ts
bun --no-env-file challenge.ts
bun --no-env-file authors.ts
bun --no-env-file judge.ts
cd ../../..
bun --no-env-file evals/session/authoring-tree/frozen.ts seed
bun --no-env-file evals/session/authoring-tree/feedback.ts
bun --no-env-file evals/session/authoring-tree/real-teaching.ts
```

The [drafts](authors.json), [routing scores](routing.json), [judge scores](judge.json) and [per-case results](results.json) contain only synthetic scenarios, responses and measurements. Passing `live` to the evaluation scripts can send missing requests to the providers. Preserve the recorded files and use new evidence for a subsequent trial.
