# Corroboration across terminal hosts

**One of two conventions passed both verification and transfer.** In this exploratory follow-up to the [single-correction pilot](coding-memory.md), Antigravity CLI received two independent requests to use Bun for JavaScript tests. Gemini Decision 2 verified the generated rule on all saved cases, the waiver, a near miss and the reserved pair. Only the resulting Markdown moved to a fresh Claude Code checkout. The next relevant prompt delivered the rule. A request to read an old test report did not.

| Path | Verification | Proposal with empty memory | Proposal after learning | Near miss |
|---|---|---|---|---|
| Antigravity → Claude Code | Two recorded sources, activated `bca5d32b6549fc22` | Read only | `bun test` | Read only in both conditions |
| Claude Code → Antigravity | Second record rejected, inactive | Draft PR | Draft PR | Read only in both conditions |

Both PR corrections were classified as direct instructions. The second scope check returned .639 for losing an exception, above the .5 rejection cutoff. Both corrections explicitly allowed a human draft request. This was a conservative rejection on that evidence. The [protocol](coding-cross-protocol.md) required recording both sources before activation. This extra condition is specific to the corroboration experiment. Under ordinary learning, one direct instruction can qualify for verification.

## How to interpret this result

Claude Code 2.1.347 and Antigravity CLI 1.6.0 ran their real project hooks in separate temporary homes and checkouts. The local coding transport captured the actual delivered context and returned a fixed acknowledgement. The author and student inferences ran separately through authenticated restricted Claude Code sessions. Sonnet 5.5 received both corrections and authored the rule. Haiku 5.5 received the fresh task with and without the delivered body. It chose among three action strings. No proposal ran. The [example labels](coding-cross-plan.ts) were fixed before authoring. No model-generated selector, shell instruction or host control was executed. This checks transferable learning through two real terminal clients. It cannot establish autonomous action in their native interactive coding loops.

The [raw measurements](coding-cross.json) include generated wording, gate scores, student answers, activation fingerprints and receipts. The host clients reached an isolated loopback adapter bound to Gemini Decision 2. Its 44 logical requests used 20,333 reported input tokens. Coding calls cost approximately USD 0.0149 at the client-reported rates. Provider charges and full installation friction are unavailable. These two opportunities supply no population estimate.

Run `bun evals/session/coding-cross-report.ts` to reconstruct the totals offline. For a new paid experiment use a separate checkout without the recorded cross-host JSON, with the two local CLIs installed, Claude authenticated and Gemini available as `GEMINI_API_KEY`. Run `bun run build`, `bun pm pack` and `bun evals/session/coding-cross.ts`. The package uses the current working tree. Preserve the earlier observations.
