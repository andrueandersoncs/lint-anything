# A live debugging practice from request to later use

**The verified debugging instruction appeared four times when due. The seven other prompts received no output.** This is one synthetic practice tested through the installed hooks using real Gemini Decision 2 scores. The [broader comparison](live-discovery.md) measures which other requests reach review.

## Protocol

Freeze [the synthetic fixture](live-activation.ts) before scoring. Use the built and packed hooks in a disposable checkout, Gemini Decision 2 without fallback, and one proposed practice about reporting reproduction. Two independent requests each need one invitation to extract and one valid source. Require the first record to stay inactive and the second to reach verification. Require all 24 prefix labels across 14 traces, including automatic quiet controls and a reserved final pair, before inspecting the active Markdown. Then submit eleven prompts in seven fresh sessions through the installed Codex hook. Expect exactly four deliveries, no repeated reminder while continuing, no learning invitations and no output at all on controls. Retain failures and keep any later variants separate. Count requests and reported input tokens with a 120,000 token ceiling. Preserve digests, scores and outcomes for offline replay.

The scripted agent supplies a paraphrase, scope, labeled examples and draft in advance. Events simulate host deliveries. No private history, external coding agent, actual debugging or desktop interaction is involved.

## Results on December 17, 2026

The two messages concerned a crashing upload and a freezing sidebar. Both requested a report of whether the agent could reproduce the failure before recommending a fix. The first successful record stayed inactive. The second independent source made it eligible. Replay passed 20 development labels and four reserved labels. The rule became active in the disposable checkout.

| Fresh input | New guidance |
| --- | --- |
| Greeting, typo in a crash guide, definition of reproducing a defect | None on all three |
| Diagnose a disappearing list | Once |
| Continue investigating, then greet the agent | None on either |
| Resume diagnosis | Once |
| Cancel and fix a label | None |
| Greeting followed by a request to diagnose dropped pages | Once |
| Diagnose a search failure with reproduction waived | None |
| Diagnose missing icons and explicitly report reproduction | Once, with no additional learning request |

| Attempt | Requests | Questions | Input tokens | Outcome |
| --- | ---: | ---: | ---: | --- |
| [Initial](live-activation-initial.json) | 6 | 30 | 3,133 | Stopped on the first record. The draft check treated one observation as a proposed general policy. |
| [Observation check](live-activation-withdrawal.json) | 70 | 334 | 36,920 | Recorded both sources and activated. Correct disclosure counts, but one extra artifact learning message on cancellation. |
| [Cross-detector restriction](live-activation.json) | 70 | 334 | 36,920 | All eleven expected hook responses. |

The second attempt checked the observation against the individual request, leaving the original rule scope check in place for activation. The last attempt used identical provider inputs and scores. On cancellation, session restriction scored 0.973 while the independent artifact detector scored correction at 0.641. Honoring the restriction in both detectors removed that extra request. The final runner explicitly fails on additional learning messages. These are regression results on known examples. The reserved pair was first seen in the second attempt. The third attempt repeats it without changing the rule.

The original runner had SHA-256 `dece3b8c3887d5c18b226ae13690d039bd286463fb249aa977ea128205e52058`. All three attempts use the same plan digest `86a14b5fce157542fd2b00a8f890471aaf6b96c74a0cd975ee33bf0fb375ca64`. Run `bun --no-env-file evals/session/live-activation.ts` after building and packing. Replay requires the ordered requests in each batch, complete score consumption and matching observations. For a separate live replication, retain the two earlier ledgers in a disposable checkout without the last one, configure `GEMINI_API_KEY` there and run `bun evals/session/live-activation.ts live`.
