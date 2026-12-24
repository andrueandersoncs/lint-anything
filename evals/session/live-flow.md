# Learning two practices from a live request

**Source identity in 0.13.0.** The updated [exercise](live-flow.ts) checks identical instructions from two separate conversations. Both practices qualified for verification. A third conversation shared a long passage and produced a review hint at record time. Repeating the practice within the original session yielded zero additional leads. The observations below describe the earlier implementation.

**December 18 update.** The current exercise checks embedded role markers in place of the old password and private-path exclusions. See the [current evidence checks](authoring-tree/recursive/novelty.md#evidence-boundaries).

**Both benchmark practices reached verification after two independent live requests.** The packaged Antigravity hook disclosed each instruction exactly when due across seven later prompts. Nine initial controls received no learning prompts.

Run `bun run build` and then `bun --no-env-file evals/session/live-flow.ts` at the repository root. The [runner](live-flow.ts) packs the project and launches its prompt hook, session review helper and argument-free CLI in disposable checkouts with an isolated home directory. It uses synthetic host messages and a loopback System One service. No history import or external provider is involved.

The first request asks for a benchmark, an explanation of the measurement method and the number of trials. The original feedback and artifact questions treat this as an ordinary assignment. A scripted agent proposes those two reporting practices, an unsupported publication requirement and another proposal scoped to product launches. The service deliberately assigns high support to the out-of-scope proposal and to a waived or contradicted practice in separate messages.

## Observations

17 December 2026 · Bun 1.4.4 · package 0.12.0 · development workspace following `e0e29f4`

| [Acceptance criterion](../../docs/design.md#phase-4) | Packaged result |
| --- | --- |
| AC 3.1 · Recognition | A Codex request produced one invitation. Two of four proposed practices yielded distinct sources. A separate request combining standing and local instructions also yielded two sources for review. |
| AC 3.1 · Silence | A greeting, typo edit, explanation request, product requirement, one-off request, prohibition on learning, read-only task, quotation and sensitive prompt all stayed silent. The product control deliberately scored high for both product and practice. |
| AC 1.2–1.4 · Provenance and failures | A different checkout, wrong session, attempt to record the initial source directly, duplicate ID, copied message, private path and missing scope all failed before model calls. A simulated outage on the second comparison returned no partial results. Retry succeeded. A source for extraction and a source for recording both failed after simulated expiry. |
| AC 3.2 · Independence | Each first record stayed inactive. Source reuse, altered IDs, changed principles, broader scopes and empty examples failed. A duplicate hook delivery made no requests. A later exact repeat generated no invitation. A paraphrase in the same conversation earned no second source. A copied passage in another conversation added no support even with two previously issued sources. A Claude Code paraphrase supplied independent support for both proposals. |
| AC 3.2 · Conflicts | A temporary waiver and a standing reversal each excluded the trial count and preserved the method source. With both proposals pending, a reversal suspended only the count. After activation, a renamed method received no new source while an additional requirement to report confidence intervals received one. |
| AC 3.2 · Verification | A simulated false match on “hi” stopped activation before reserved examples were opened. With that error removed, both rules passed replay against the supporting pairs, exception, near miss, automatic silence checks and fresh final pairs. Each earned one live activation with two source sessions. The packaged CLI exited 2 with only session rules installed. |

### Cancellation and withdrawal

The earlier implementation rejected any unused source once another prompt arrived. The installed test reproduced this by submitting “What day is it?” between the invitation and extraction. The helper returned `No current practice source`. The revised [exercise](live-flow.ts) preserves both practices through that question and an unrelated correction to the app title. The helper checks each later message separately for each proposed practice. Both returned references retain the exact deadline of the original source. A separate [three-harness exercise](discovery/nomination.ts) carries the source across two prompts on each host, including an Antigravity Stop without a readable transcript. Both exercises use scripted scores.

The exercise also starts a second prompt or a tool request before the first prompt finishes checking for a withdrawal. Previously the later hook erased the original reference. Now the session retains the first unchecked position. The next prompt or the helper checks each pending human event separately. In both races “What day is it?” preserved the two practices and “Do not save that feedback.” prevented extraction.

The record helper then sees “Explain the build output.” followed by “Which task ran last?” while it is waiting for its final answer. The stale attempt writes nothing. A retry checks both prompts before recording, verifying and delivering the two practices. Separate tests inject a withdrawal, an unmatched tool result or expiry during the final check. Each blocks publication and a retry makes zero model requests. After all handles have been consumed, subsequent prompts no longer run the continuation checks.

The [Gemini Decision 2 replay](learning-continuation.ts) checks [50 recorded request and response pairs](learning-continuation.jsonl) with the actual request encoder. Run `bun --no-env-file evals/session/learning-continuation.ts`. Sixteen distinct synthetic follow-ups were each checked as Codex and Antigravity events. Claude Code uses the same prompt representation as Codex. Nine of those follow-ups also tested two proposed practices each. The initial wording missed “Please ignore my earlier feedback.” The later wording separated retracting all earlier feedback from a ban on saving it. We used these examples to refine the questions, so this is a regression suite.

All 50 choices to continue or withhold agreed with the labels. Of 19 withheld decisions, six were uncertain. For instance, on “Do not save that feedback.” the Antigravity ban score was roughly 0.207. It exceeded the 0.20 limit for confidently ruling out a ban. Only clear negatives across all restrictions permit continuation. For “Do not save the run count instruction. Keep the method.” the per-practice scores for forgetting the count and the method were 0.835 and 0.028 respectively.

#### Historical cancellation control

The first run of the cancellation checks exposed two defects. Attempting to record two sources after the human withdrew the request still sent two model requests. An interrupt during the conflict comparison rejected extraction but changed the pending candidate. After the fix, recording the withdrawn sources made zero requests. Interrupting during the comparison with further checks outstanding or during the last model call left the pending file byte-for-byte unchanged. Both cases made zero subsequent requests.

The extended run made the artifact detector favor learning from restricted prompts. All three remained silent. A correction of an active method combined with a new confidence interval requirement returned one invitation, identified the active rule for review and supplied only the new source. A policy reversal matched both pending subjects. Even when the agent submitted only the supported method, the helper independently checked and suspended the disputed count. A 33-rule control placed two familiar methods on opposite sides of the feedback batch boundary. One comparison over the full set correctly withheld an invitation. When a compound request's covered practices exceed the 24,000-byte comparison budget, the hook conservatively skips discovery.

### AC 2.1 and 3.3 · What the next agent received

Only the two verified Markdown rules were copied to a different checkout. These prompts arrived in order in one fresh Antigravity conversation.

| Prompt | New guidance |
| --- | --- |
| hi | None |
| Report one benchmark for the router. | Describe the measurement method. |
| Report repeated runs for the router. | Give the number of trials. |
| Summarize the benchmark using the usual timing method and trial counts. | None |
| Cancel that task. Just say hello. | None |
| Please correct a typo in the title. | None |
| Summarize the benchmark using the usual timing method and trial counts. | Both instructions once |

The service used fixed scores of 0.99 and 0.01. These observations measure integration behavior only. They cannot estimate decision-model accuracy, the frequency of unwanted guidance in ordinary sessions or how often a coding agent would author the right proposals.
