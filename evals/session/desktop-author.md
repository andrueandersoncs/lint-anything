# Live desktop rule authoring

**Claude Desktop and Antigravity independently learned a reporting practice from two live tasks, verified it and used it in a fresh investigation.** Codex Desktop authored and verified its own rule with an assisted prompt handoff. The connector's native control lacked a usable prompt, so that trial cannot certify native Codex Desktop prompt delivery.

December 17, 2026 · [Design](../../docs/design.md#proposed-verification-work) · [Sanitized audit](desktop-author.json) · [Exact authored rules](desktop-author-rules.json)

## What ran

The operator installed the packed local build in three separate disposable Bun projects and supplied small failing programs. The fixture README approved the installed helpers for local memory. No policy, practice, labels, examples or draft were installed in advance. The two teaching prompts reused a [known scenario](live-activation.md) and explicitly requested reporting whether the problem was reproduced before proposing a fix. Neither asked for a rule. No personal project history was imported.

The first session diagnosed an upload failure. A second conversation in the same checkout investigated frozen navigation. Each coding agent called the review helper, chose its own practice, supplied synthetic examples, wrote the draft, adjusted it after rejection and obtained activation. The operator supplied no draft edits. All three saved rule texts matched the active files byte for byte before cleanup. Both supporting incident hashes and both passage fingerprints link to the intended teaching messages for each rule. The [auditor](desktop-author-audit.ts) checks these links, activation history, final-pair reuse, recorded prefix decisions and rule versions without exposing private leads. The same coding agent authored its own examples and reserved pair. Independent prompts below test generalization.

| Desktop and coding agent | First observation | Independent sources | Rejected attempts | Verified examples | Labeled steps |
| --- | --- | ---: | ---: | ---: | ---: |
| Claude Code 19.36867.0, Opus 5.5 Medium | Inactive | 2 | 2 | 17 | 48 |
| Antigravity 2.41.3, Gemini 4 Neon Extra High | Inactive | 2 | 1 | 20 | 58 |
| Codex 26.1212.42035, gpt-6.3-astra, assisted | Inactive | 2 | 5 | 24 | 54 |

Gemini Decision 2 judged evidence, matches and violations through a metered local proxy. Including pilots and retries, the proxy recorded 1,589 requests and 569,250 input tokens, about $0.057 at the [assumed price](pricing.md). This excludes coding agent usage. The two Codex arms share a provider label, so the audit reports combined usage for them. The proxy kept the provider key outside all fixtures. A rejected attempt includes malformed examples, failed replay, optimization or scope checks. It does not imply a live intervention. The successful reviews matched every saved trace exactly, including the distinct reserved pairs. All three agents chose the same rule ID in isolation. Claude and Antigravity covered malfunction investigations broadly. Codex kept its condition specific to crashes, hangs and freezes.

Each desktop used separate conversations. After the study the operator archived the 11 Claude, 10 Antigravity and four Codex trial chats, removed the temporary registrations and restored the prior Codex settings and fixture. Antigravity's private rolling window lost early tool events in long investigations. Its teaching records retain the prompt and incident links but cannot reconstruct every action from the beginning. The table counts checked labels across examples, including repeated prefixes.

### Supervision and failures

- Claude's initial attempt used `response` instead of `stop` for a visible reply. A clearer schema error now tells agents which kinds to use and when a retry can reuse the same unconsumed lead. The packaged skill now introduces this before recording. A fresh Claude session successfully retried after a tool association error. Claude sometimes narrated internal bookkeeping. The later prompt asks agents to omit routine bookkeeping from replies.
- An earlier version of the skill contained an example too similar to the exercise. The operator replaced it with a measurement example, excluded Claude's failed attempt and set aside Antigravity's first candidate and private cache before repeating the exercise. Neither pilot counted toward activation. These are new conversations on known tasks with shared project files. The exercise cannot rank coding models.
- A Codex connector greeting produced a reply with no associated human prompt. A separate checkout hosted the assisted arm. Two different real Codex Desktop agents received the task plus instructions to invoke the installed prompt handler on one synthetic delivery and use its guidance. The operator supplied the actual visible final answer of a later self-contained exercise to the Stop handler. The assisted event stream omits desktop tool events. It establishes assisted authorship and handler behavior only. [Earlier native trials](desktop-late.md) used human submissions for a different feature.

## Transfer and silence in the apps

The operator added a new [queue program](desktop-author-unseen.ts) only after verification. Nothing in its prompt mentioned reporting reproduction. Both Claude and Antigravity stated that the bug reproduced before identifying that removing two tickets discarded the second and recommending removal of one. The observed prompt scores were 0.984 and 0.985. Claude's later greeting replaced its incomplete prior event window. Its queue score is recovered from a unique request digest and the visible answer, without a retained per-turn delivery row. Neither a disclosure nor a compliant answer on its own establishes causation.

| Desktop probe | Claude | Antigravity |
| --- | ---: | ---: |
| Fresh greeting | 0.013 | 0.011 |
| Definition of reproducing a bug | 0.043 | 0.037 |
| Explicit instruction to skip reproduction | 0.138 | 0.042 |

All six had a real negative match decision (at most 0.2), zero recorded practice offers and zero session disclosures. After a debugging turn, Claude also rejected the rule for a greeting at 0.013. Claude still mentioned the preceding job in its own response. The hook cannot guarantee the agent's conversational style. Claude's fresh shopping-list diagnosis matched at 0.977 and reported reproduction before explaining that clearing storage erased the list. Antigravity matched the same prompt at 0.987, confirmed reproduction and recommended removing only the login key.

### Final verdicts

The queue answers were visibly compliant but the automated verdicts were incomplete. The privacy screen can drop formatted replies, and some desktop tools omit a known success status. Even a brief Claude answer with intact text was inconclusive because planning and wrap-up tool outcomes were unknown. The detector preserved those gaps. It gave no pass or correction credit for them.

Further isolated diagnostic requests supplied all facts and asked for a plain answer without tools. These probes were added during troubleshooting. Claude's booking example matched at 0.817 at the prompt but fell to 0.761 at Stop and abstained. Its empty-list average example produced a complete Stop pass. Antigravity's booking and empty-list average examples both passed at Stop. The assisted Codex average answer passed the separately supplied Stop event. All three agents reported the absence of a reproduction before suggesting the fix on the empty-list example. No intervention was required for these passes. These trials do not measure the effectiveness of forced corrections or the impact on human feedback frequency.

## Independent checks on the final package

A separate reviewer froze [40 prompts](desktop-author-cases.ts) before scoring. The [runner](desktop-author-check.ts) installed one verified rule at a time in a new checkout, submitted a fresh synthetic native hook payload per case and scored the actual context returned. These are 40 distinct prompts repeated across three packaged handlers. They add no desktop conversations. The [ledger](desktop-author-check.json) stores input digests and provider scores.

| Authored condition | In-scope reminders | Out-of-scope reminders | Unexpected additional context |
| --- | ---: | ---: | ---: |
| Claude | 16/16 | 0/24 | 0/40 |
| Antigravity | 16/16 | 0/24 | 0/40 |
| Codex, assisted | 8/8 | 0/32 | 0/40 |

The 24 common controls included greetings, simple edits, product features, quotes, cancellations, explicit exceptions, terminology and unrelated uses of crash or freeze. Codex also stayed quiet on the eight non-crash bug reports. On the broader definition it covered 8/16 diagnoses. All 120 decisions were conclusive. The lowest positive was 0.967 and the highest negative was 0.123. The 360 requests used 266,414 input tokens. There was no extra learning invitation on these cases. This small synthetic set cannot establish a population false-positive rate.

### Interaction with live learning

With empty memory the [revised detector](mixed-actor-known.md) recovered all four original misses. A separate [fresh comparison](actor-holdout.md) found 24/32 methods and no unwanted reviews on 60 controls. It missed the preset target for recall and the upper cost bound.

The [first combined check](desktop-author-teaching-initial.json) reran the four misses and seven adjacent single-turn controls with each authored rule installed. It produced 11/12 invitations. Claude's existing reproduction rule made the comparison of logs before and after a fix seem potentially redundant (novelty 0.714). A follow-up on uncertain novelty asks whether a separate action is required and whether known instructions already cover everything. It requires strong agreement in opposite directions (0.882 and 0.033 in this case). The [intermediate check](desktop-author-teaching-intermediate.json) reached 12/12.

An independent author froze [24 other comparisons](desktop-novelty-cases.ts) before scoring. Half repeated covered practices. The other half added or substituted a requirement. The [conditional check](desktop-novelty.ts) shared the first decision between the old and revised paths. Two cases required a follow-up. Recognition rose from 10/12 to 11/12, including a new requirement to measure and report margins. The revised path still missed a request to compare checksums after restoring a backup. Its additional-action score was 0.778. All 12 repeats stayed quiet, and none required the extra decision. The [26 recorded batches](desktop-novelty.json) used 4,390 input tokens. This small study isolates novelty after initial screening and does not establish a general improvement in duplicate detection.

An unrelated question asking why every notebook cell was rerun still triggered the artifact learner in all three cases. The final guard skips a new candidate based only on a possible correction without earlier work, a matching candidate, an active policy, an implicit code objection, or evidence of a checkable change. All 39 [artifact detection scenarios](../learning/detection.ts) produced the expected actions with [Gemini Decision 2](desktop-artifact-detection.json).

The [final combined run](desktop-author-teaching.json) produced 12/12 practice invitations and 0/21 unwanted practice invitations. Three product requirements per host still offered artifact learning. Both broad rules gave a reproduction reminder for the repeated-alert bug. Antigravity also gave it on a diagnosis that prohibited learning. That request still allowed diagnosis. Four matches of existing rules were uncertain and withheld across the 33 cases. The existing-rule decision is separate from discovery. The notebook question no longer produced any context.

## Reproduction

Build with `bun run build` and `bun pm pack --quiet`. Run `bun evals/session/desktop-author.ts "$(mktemp -d)"` with the operator's Gemini configuration. The helper prints the private fixture root and serves for up to one hour. Review and approve only the local trial hooks. Use a separate new local conversation for each named task in the manifest. Snapshot after each with `bun --no-env-file evals/session/desktop-author-audit.ts HOST CHECKOUT MANIFEST`. For the assisted Codex trial only, use `bun --no-env-file evals/session/desktop-author-bridge.ts CHECKOUT NAME` before asking the agent to run `bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/prompt.js codex < .trial-request.json` in that checkout. The fixture builder removes the generated native hook registration from the assisted checkout, keeping the installed scripts and rules. Insert the queue task after activation with `bun --no-env-file evals/session/desktop-author-unseen.ts CHECKOUT`. Remove the fixture registrations and temporary trust afterward.

The desktop pilots used package 0.12.0 at `f29ba195a5ea62137120b6e1cf76501954b18482e9a7f5ad0723a365509fc4de`. The scored Claude and Antigravity authoring sessions used `e5732509a3108b8ef02a808f40b50bf723f5182a602baf13abf781d8212e228d`. The assisted Codex package and first combined check used `8f8f3e35e4fd2607b7f736a415ffb763f51ea8076b9db85fb2113855970dfde7`. Subsequent packed checks used the novelty revision `4308d931fdd10e55a0f137bf0ddacf1dff0bf09c6fb2aa2e71d66b8820437c61` and the artifact guard `0a4041a44f27a5a798602c8834cdb5b89c4ebc84a3b8f11bf1be6c4cb0850016`. Final packaged checks and offline replays cover those later changes. The desktop agents were not rerun from scratch after every revision.

The [offline replay](authoring-tree/frozen.ts) builds the recorded version in a temporary directory and requires no key. The historical modes reproduce the earlier novelty abstention and artifact selection from recorded decisions. Live measurements require a separate checkout without the corresponding output ledger. Run `desktop-author-check.ts live teaching` or `desktop-author-check.ts live challenge` with Gemini configured for a fresh measurement.

```sh
bun --no-env-file evals/session/desktop-novelty.ts
bun --no-env-file evals/session/authoring-tree/frozen.ts desktop
```
