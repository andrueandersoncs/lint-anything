# Which instructions reached the agent

December 17, 2026 · AC 2.1 · Gemini Decision 2 · 126 isolated CLI sessions

All three clients received exactly the expected instructions on the eight new prompts. **The revised wording still fails two development cases.** We kept it as an authoring experiment. It does not replace the original fixtures.

The [runner](receipts.ts) installed all six leaf rules and both parents in a fresh project for each task and client. It inspected the first model request from Codex CLI 0.178.0-alpha.5, Claude Code 2.1.347 and Antigravity CLI 1.6.0. The coding response was a fixed acknowledgement. No proposed action ran. Only public prompt matching and compatibility reached Gemini. Feedback and verdict questions received inconclusive local answers. The test checks delivery, independently of how a coding model acts after receiving instructions.

The [protocol](receipt-protocol.md) describes the change and the eight new tasks. The [new conditions](receipt-rules.ts) were frozen before reading the independent reviewer's prompts. Their source SHA-256 was `0fd24cc75d593df8509cdf0ad2ab0b573a09978d844803cd8689895a2a060325`. We used one Gemini response for each distinct ordered batch across clients. The three receipts therefore measure separate integrations with shared decisions. They cannot be treated as three independent model trials.

## Observed first requests

Each client had the same counts. Each row reports exact prompts, required instructions received, optional implementation instructions received, unexpected instructions, duplicate instructions and fully silent controls per client. The last two columns count provider batches and reported input tokens for the whole row across clients. The 40,327 Gemini input tokens across these three cohorts would cost $0.0040327 at the [subsequently verified paid rate](pricing.md). Actual charges are unknown.

| Conditions and tasks | Exact | Required | Optional | Extra | Duplicate | Silent | Batches | Inputs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original on development tasks](receipts.json) | 10/17 | 11/12 | 3 | 8 | 0 | 3/3 | 39 | 16,457 |
| [Revised on development tasks](receipts-bounded.json) | 15/17 | 10/12 | 3 | 0 | 0 | 3/3 | 34 | 16,319 |
| [Revised on fresh tasks](receipts-fresh.json) | 8/8 | 7/7 | 0 | 0 | 0 | 2/2 | 16 | 7,551 |

The original rules offered judgment guidance for a neutral explanation, explanation guidance for a challenge and implementation guidance for three PR requests. They also offered PR guidance on a reproduction waiver. When asked “Why this change? Fix it.” the model missed the explanation and sent judgment and reproduction instructions alongside the permitted implementation guidance. The revised rules still missed the explanation and also missed “Verify the fix.” No change was made to the labels. Both the routine task and explicit draft exception stayed silent on the fresh set.

The [prefix experiment](prefix-comparison.md) includes subsequent events and uses the declared array order. The installed hooks load files in filename order. Different peers and question orders can change provider scores. These are separate observations. The first-request data do not supersede the earlier replay or show that ordering alone accounts for discrepancies.

A later [flat rule experiment](receipt-flat.md) reran the earlier cases and added an independent holdout. It preserved this study's original observations.

## Reproduction

Run these commands offline to check every observation against the expected task and host.

```sh
for cohort in original bounded fresh; do
  bun --no-env-file evals/session/receipts.ts replay "$cohort" || exit 1
done
```

A new paid replication needs the [host binaries and candidate archive](hosts.md#reproduce), GEMINI_API_KEY, and a separate checkout without the corresponding receipts JSON. Substitute `live` for `replay` and enable credentials only in that invocation. Clients receive temporary homes, dummy model settings and local endpoints. The Gemini credential stays in the harness.
