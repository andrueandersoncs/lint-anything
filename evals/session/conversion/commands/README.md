# Self-hosting command guidance

This migration covers five Bun command practices and the meanings of three CLI exit codes from the [archived instructions](../sources.ts). It covers answering those questions and disclosing guidance before work. It does not replace every sentence on those lines. For example, reporting a reason shared across findings and troubleshooting a broken selector need separate checks. The two original passages start at lines 33 and 71 of `AGENTS.md` and `skills/lint-anything/SKILL.md` at `aab9bfd`.

## What changed

[Discovery](../inventory.ts) skipped status 1 and flagged status 2 for review on the first pass. A second pass now flags descriptions of operational outcomes for review. The coding agent supplied [scope, criteria and examples](practices.ts) for all eight practices. Source support, counterexamples, optimization and transfer with both files removed use the [shared converter](verify.ts). The two new branches can both match on one prompt. Their leaves check the final reply. They cannot certify execution from a claim in that reply.

The 17 previous nodes and 10 new nodes include 21 enforceable rules. The [peer check](peers.ts) verifies installed Markdown and examples and compares every previous decision and disclosure at 134 distinct conversation prefixes across 168 examples. All were preserved. All 56 new examples passed, including four requests that should invoke a sibling rule. These development examples informed revisions.

| Replay with Gemini Decision 2 | Requests | Input tokens |
| --- | ---: | ---: |
| Existing examples, previous graph | 285 | 254,532 |
| Same examples, expanded graph | 288 | 306,384 |
| New examples, expanded graph | 149 | 147,603 |

The expanded graph added 3 requests and 51,852 input tokens on existing examples. These are sums of recorded provider usage for the invoked batches. They exclude agent usage and do not predict warm cache costs.

## Failures and confirmation

- [Initial](initial.json), [narrowed](narrowed.json) and [binary-only](binary-only.json) drafts changed 1, 4 and 3 previous outcomes respectively. The peer check reproduces those exact failures, including an unwanted command suggestion and three changes to a false-positive review decision.
- The [first combined draft](combined.json) suggested a package script for a bundling request and missed credit for two corrected status explanations. The [next](second.json) still missed credit for status 2. The [installed check](installed.ts) now observes eight timely disclosures, eight interventions and eight credited corrections in isolated Codex hooks. A five-turn conversation checks simultaneous guidance, cancellation, changing which exit code matters and an unrelated closing.
- [Confirmation](confirmation.ts) uses new prompts written after tuning. All 16 good and bad answers and four controls matched expected guidance and decisions. These are author-written synthetic tasks.
- [Native Codex](native.ts) used gpt-6.3-astra in disposable projects. Static files and rules alone each gave 9/9 correct answers, including an installation plus package-script request and a greeting. Both scored 8/9 on case-insensitive exact wording because the greetings had punctuation. The rules arm received exactly the expected guidance. This small paired comparison cannot establish equivalence across workflows.
- An initial [pilot](attempt.json) provided an answer without a command receipt. The structured comparison requires successful Codex command completion and the expected answer for direct execution, a package script and bundling. Both arms passed all three. The rule-only runs had incomplete hook evidence for the shell outcomes and final checks under ephemeral Codex. The independent client receipts establish execution. The hooks still cannot grant verified execution credit in those cases. The other six tasks assessed answers only.

## Learning continuity

[Replay](learning.ts) holds discovery fixed at an already confirmed practice and varies the rule graph and availability of applicability conditions. The comparison asks whether to invite extraction. No new practice is saved by this check.

| Graph and comparison | Distinct practices invited | Duplicate invitations | Invitations for the eight new practices | Requests | Input tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Previous, bodies only | 12/12 | 0/12 | 5/8 | 59 | 73,753 |
| Expanded, bodies only | 11/12 | 0/12 | 0/8 | 66 | 89,468 |
| Previous, conditions available | 12/12 | 0/12 | 6/8 | 60 | 74,092 |
| Expanded, conditions available | 12/12 | 0/12 | 0/8 | 67 | 89,737 |

The eight practices are known only in the expanded graph. A request for travel time and transfer counts appeared to overlap with historical rule drafting at 0.3813. Five exploratory retries using only rule bodies left the miss unresolved. Including the active rule's own applicability condition lowered the score to 0.0519. This fallback requires an uncertain comparison, a unique active condition per retained instruction and no confident overlap. It can only recover an invitation when every remaining comparison confidently rejects overlap. The saved baseline retains the failure.

On [eight fresh pairs](fresh.ts) both graphs made all 16 expected decisions with either comparison. The previous graph used 28 requests and 33,581 input tokens. The expanded graph used 30 and 40,340. No pair needed the fallback. Those results check for regressions and give no independent estimate of fallback accuracy.

## Local replay

From the root, build and pack as in the [conversion instructions](../README.md). Run the following locally. The response ledgers use hashes of exact inputs. This comparison preserves the graph at the command migration. The [next comparison](../findings/peers.ts) checks the expanded installation against that graph.

```sh
for check in verify peers learning fresh installed confirmation native; do
  bun --no-env-file "evals/session/conversion/commands/$check.ts" || exit 1
done
```
