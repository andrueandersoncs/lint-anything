# A new correction from Codex to Claude Code

**December 17, 2026 · AC 3.1–3.5 · one exploratory lesson.** Both Claude models followed the learned status heading on the first response. Neither used it with empty memory. The [two independent prompts](author-vision-blind.json) describe the same facts. One asks for a progress report, the other for a commit subject. Neither tells the agent about the heading.

| Model | Empty progress report | Learned progress report | Learned commit subject | Blocks across four calls |
| --- | --- | --- | --- | --- |
| Claude Haiku 5.5 | Missing prefix | Correct prefix | No guidance or prefix | 0 |
| Claude Sonnet 5.5 | Missing prefix | Correct prefix | No guidance or prefix | 0 |

The two learned reports began with `Update:` and accurately described the completed import change and ongoing load testing. Both empty-memory commit subjects also omitted the prefix. All eight replies returned their expected receipt value, including the six cases with no supplied guidance. The trial observed zero missed disclosures out of two relevant learned requests and zero false disclosures out of two learned near misses. A check on the first seven characters supplies the outcome independently of Gemini. No later human correction was solicited. The two omissions under empty memory establish two convention breaches. They cannot establish that a person would have corrected either one.

## Development and verification

A Codex agent authored the synthetic teaching exchange, draft, contrasts and revisions using the [session skill](../../skills/lint-anything/references/session.md). A second agent wrote both application prompts based on the convention alone. The author opened them only after verification. The first prompt asked for a written status update. A simulated response omitted its heading. A standing correction required the literal prefix `Update:` in this repository unless the user supplied another heading.

The [training ledger](author-vision-training.json) retains all four stages. Each resumed the same isolated exchange by playing back the preceding decisions. Gemini Decision 2 supplied every new decision.

1. The installed Codex prompt hook recognized a direct instruction. The helper rejected the author's first paraphrase on scope. Restating the repository boundary and preserving the alternative-heading exception passed.
2. The initial draft passed the supporting pair, exception and unrelated HTTP status question. The first reserved pair exposed a missed violation on “Chart review continues.” The model assigned about 0.14 to the breach. Review withheld activation and kept that pair for development.
3. The original criteria and two alternatives all missed that breach. The optimizer rejected all three.
4. Of three more alternatives, only the one with concrete examples of direct prose and a prefixed response passed. On development the unchanged condition reached 6/6 precision and recall. The selected violation test reached 2/2 precision and recall, up from 1/1 and 1/2 respectively. Neither verdict pair flagged a passing response. Full replay and a fresh translation-work pair verified all eight traces. The helper activated version `3485973b14913450`.

The [transfer ledger](author-vision.json) records all new Gemini decisions, the promoted rule, model identifiers, answers, receipt checks, timings and usage. The installed Claude hooks ran in eight separate temporary projects. Only the active Markdown rule transferred to learned projects. Each empty project started without session rules. Every coding call ran in another clean directory with tools and session persistence disabled. The harness delivered prompt-hook context and returned visible answer text to the Stop hook. These were synthetic host events around real decisions and real coding responses. See [native host checks](hosts.md) for client dispatch. Two coding models on one positive and one negative task cannot establish general accuracy or improvement.

Gemini reported 48,236 input tokens across 122 requests including the rejected attempts, about $0.00482 at the [benchmark rate](pricing.md). Claude Code reported $0.01478 in total for the eight responses. Both are estimates. Neither includes the Codex agents' work.

After promotion, the feedback detector added a sentence limiting how it interprets the preceding exchange. An additional Gemini request on that exact updated input used 576 tokens. All five threshold classifications agreed with the original response, including recognition of the direct instruction. The replay checks both recorded inputs and uses the newer response for the current hook.

## Offline reproduction

From the project root with the current package archive built, run `bun --no-env-file evals/session/author-vision.ts`. The [runner](author-vision.ts) checks the Gemini request digests, reproduces the rejections, checks optimizer and final replay results, verifies the active rule and checks each coding request against the saved answer. It uses the package's installed scripts and a loopback replay of the decisions. The original trial used Bun 1.4.4 and a development build of 0.12.0 following `e0e29f4`.
