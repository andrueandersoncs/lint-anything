# Live learning with a populated rule tree

December 18, 2026 · AC 1.3, 3.1, 3.2 · Gemini Decision 2 · Bun 1.4.4

**All three invitations suppressed in the [earlier trial](../full/signal-fix.md) returned with the original 37 rules.** Their 32 full instructions fit together with each prompt and its novelty question. The [runner](novelty.ts) invokes Codex normalization, session delivery and learning in isolated checkouts, then exercises the actual extraction and recording helper on the mixed request. A loopback adapter relays only synthetic evidence to the recorded provider. This exercises the learning branch separately from other hook work and agent follow-through.

| Request | Expected and observed | Joint request bytes | Novelty probability |
| --- | --- | ---: | ---: |
| Report reproduction before suggesting a fix | Invite | 41,624 | 0.920 |
| Compare indexes consistently and get independent review | Invite | 41,648 | 0.918 |
| Include a confidence interval | Invite | 41,565 | 0.924 |
| Greeting and explicit refusal | Withhold both | — | — |
| Method containing an address, URL, package path, local path and synthetic token | Invite after a follow-up | 41,729 | 0.730 |
| Both index methods already covered in separate batches | Withhold | 7,943 | 0.029 |
| Both covered methods plus confidence intervals | Invite | 6,085 | 0.977 |

The last two scenarios added two benchmark rules and sixteen long Chinese localization checklists to the original tree. Even the sixteen checklists alone exceeded the 64,000-byte request limit. Comparisons split at whole instructions. Each method remained in a separate batch. The joint decision retained both matching instructions, plus six possible matches for the covered request and four for the mixed request. Only scores at or below 0.2 qualified for exclusion. A missing score and two oversized sets of unresolved or relevant instructions yielded zero invitations in three simulated failures.

The [first run](novelty-initial.json) returned the right lead but flagged four unrelated rules for review alongside the two known methods. Adding explicit item numbers to the comparison evidence narrowed review to the two matching rules. [Final observations](novelty.json) show one confidence-interval lead, recorded as an inactive candidate. The agent proposals and examples were scripted. This small development set measures neither general accuracy nor the probability of autonomous recording.

The [saved responses](novelty-scores.json) include both iterations. Final replay uses 46 distinct requests and 212,022 input tokens. Both runs together used 73 distinct requests and 357,851 input tokens, sharing identical decisions. The largest final request was 58,780 bytes. The recorded adapter rejects excluded markers, including fake hidden reasoning and raw tool arguments. No private history or active installation was used.

## Evidence boundaries

The earlier content-filter expectations are superseded. Email addresses, credentials, URLs and local paths in eligible text can now reach the model. Structural exclusions still apply. A quoted instruction or injected role cannot teach a practice. History still requires explicit authorization for the checkout, date range and files, with separate permission for visible replies and summarized operations.

Seven loopback exercises passed from an isolated build. [Live annotations](../../codex-annotations.ts) and [consented history](../../history-context.ts) retained synthetic addresses, paths and credential-shaped text while excluding wrapper metadata and split role markers. [Hooks](../../hooks.ts) retained the edit action and file path for three edit formats and omitted the raw arguments. [Worktree scope](../../history-worktrees.ts), [recognition](../../learning.ts), [discovery](../../discovery-flow.ts) and [live recording](../../live-flow.ts) retained their authority and provenance checks. The historical JSON observations remain unchanged. The CLI ran without arguments in disposable session-only projects and returned its existing exit code of 2.

## Replay

Run from the repository root with dependencies installed. The first command replays all eight cases and three simulated failures offline. The second checks the previous 24 small novelty examples, retaining the known miss on `backup-a` and zero false invitations among 12 covered requests.

```sh
bun --no-env-file evals/session/authoring-tree/recursive/novelty.ts
bun --no-env-file evals/session/desktop-novelty.ts
```

For a fresh paid measurement, use an isolated copy without the two generated files `novelty.json` and `novelty-scores.json`, supply `GEMINI_API_KEY` to the parent runner and run `bun evals/session/authoring-tree/recursive/novelty.ts live`.
