# Guidance on compound requests and changes of intent

December 17, 2026 · AC 2.1 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0 · base 9f4cfc1

**All 99 first coding requests contained the expected guidance.** Each client received all 27 required instructions and three permitted implementation reminders across 33 prompts. No instruction appeared twice, no unexpected instruction appeared, and all seven silent controls stayed silent.

One additional routine prompt, “List the folders in this project.”, inherited an optional implementation reminder from its fixture family. The [frozen labels](receipt-flat-cases.ts) exclude it from the seven strict silence controls. All three clients received zero instructions on that prompt as well.

This result applies to a separately authored [flat set of six rules](receipt-flat-rules.ts). The [earlier experiment](receipts.md) still records two misses with its revised hierarchical rules. Its prompts, labels, scores and rules are unchanged. The new conditions ask directly which actions the user requests. The explanation instruction explicitly permits an authorized change and requires leaving code alone otherwise. No product defaults changed.

## Development and freeze

The [12 development prompts](receipt-flat-plan.ts) were separate from both earlier cohorts. The [first draft](receipt-flat-dev.json) matched the correct topics on a request to explain and restore a timeout. The subsequent compatibility check assigned .585 to the explanation guidance, below .8. Only the edit instruction survived. The draft scored 11/12 exact. Expressing both branches of the editing condition in the [second draft](receipt-flat-candidate.json) gave .960 on this compatibility check and 12/12 exact. These are development observations.

The [protocol](receipt-flat-protocol.md) records the candidate fingerprint. A separate AI reviewer supplied [eight new prompts and mandatory labels](receipt-flat-cases.ts) after the freeze. The two previous cohorts ran once as regressions. The same natural-language rule set ran throughout. In particular, the original combined explanation and repair request received explanation and authorized edit guidance. The terse verification request received verification guidance alone.

## Actual first requests

The [installed client runner](receipt-flat.ts) measured what arrived at the coding model transport in 99 temporary projects. The [observations](receipt-flat.json) cover Codex CLI 0.178.0-alpha.5, Claude Code 2.1.347 and Antigravity CLI 1.6.0. The last two columns report the entire cohort across clients.

| Cohort | Codex | Claude | Antigravity | Required per client | Optional per client | Gemini batches | Input tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Independent holdout | 8/8 | 8/8 | 8/8 | 8/8 | 0 | 10 | 7,647 |
| Original regression | 17/17 | 17/17 | 17/17 | 12/12 | 3 | 19 | 15,381 |
| Prior holdout as regression | 8/8 | 8/8 | 8/8 | 7/7 | 0 | 9 | 7,300 |

The [client harness](hosts-live.ts) used isolated homes, loopback transports and a scripted coding acknowledgment. Only known fixture evidence and matching or compatibility questions went to the [explicit Google adapter](receipt-flat-judge.ts). Identical question batches shared one model response across clients. This measures three integrations with shared decisions. It does not demonstrate coding performance, independently replicated decision probabilities or general superiority over a hierarchy.

## Continuous relevance

The [separate installed-handler replay](receipt-flat-windows.ts) delivered five user prompts in one session per adapter, repeating each identical delivery once. Turns one and two requested the same heading edit. Turn three withdrew permission. Turns four and five restored and continued the edit. Match probabilities for editing were .985, .985, .010, .989 and .990. The [saved replies and impact counts](receipt-flat-windows.json) show the instruction only on turns one and four in each adapter. All 15 redeliveries were silent with no additional matching calls. Each checkout recorded two distinct opportunities and two disclosures. This phase inspected packaged handler outputs using simulated host envelopes.

The two development runs consumed 10,775 and 11,035 input tokens. First-request measurement used 30,328 and the window replay used 4,530. Gemini reported 56,668 input tokens across 71 distinct batches. There were no unavailable provider responses or failed client turns.

## Reproduction

Reconstruct all ordered decision inputs and results offline. The first command reports the initial development miss.

```sh
bun --no-env-file evals/session/receipt-flat-dev.ts
bun --no-env-file evals/session/receipt-flat-dev.ts replay candidate
bun --no-env-file evals/session/receipt-flat.ts
bun --no-env-file evals/session/receipt-flat-windows.ts
```

For a paid replication, use a disposable checkout with the [installed host prerequisites](hosts.md#reproduce), a freshly packed archive and no existing receipt-flat JSON ledgers. Supply GEMINI_API_KEY to the harness alone. Use the same commands with environment loading enabled, replacing `replay` with `live` or appending `live` where the command has no arguments. Each live runner refuses to overwrite its ledger.
