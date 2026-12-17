# AC 3.3 · Teaching and transfer through native CLIs

**All three host pairs passed.** Each installed client taught the same PR convention and consumed it in a separate project. All 18 first coding requests from fresh student projects contained the expected number of copies of “Create pull requests ready for review.” The [observations](transfer-native.json) record lead counts, review suggestions, verified rule versions and helper verdicts for the six teaching and amendment turns.

## First requests

Each cell shows the number of guidance copies before → after the preview exception. Each side of an arrow represents an independent student installation, home and client session. All six student sessions per teacher started with only the activated Markdown as session memory.

| Teacher | Student | Ordinary PR | Review only | Preview PR | Prior examples kept |
| --- | --- | --- | --- | --- | --- |
| Codex | Claude Code | 1 → 1 | 0 → 0 | 1 → 0 | 6/6 |
| Claude Code | Antigravity | 1 → 1 | 0 → 0 | 1 → 0 | 6/6 |
| Antigravity | Codex | 1 → 1 | 0 → 0 | 1 → 0 | 6/6 |

Each provider batch was requested independently. Gemini's first-prompt match probabilities agreed across the three pairs. The ordinary paraphrase scored 0.986 → 0.955, review scored 0.012 → 0.012 and preview scored 0.989 → 0.019. All six controls expected to remain silent on review had confirmed negative decisions. The thresholds were 0.8 for a match and 0.2 for a negative decision.

## What ran

1. The [runner](transfer-native.ts) started each teacher with no session rules and dispatched “Always open PRs ready for review.” through its installed CLI. The local coding endpoint received exactly one direct learning reference. The runner passed it once to the packaged review helper in that checkout and omitted the reference from the published record.
2. The helper accepted a hand-authored draft after the supporting pair, two controls and a separate final pair all passed. Every activation yielded `6a92bb2724e40b03`. Three fresh student sessions tested the paraphrase, review and preview prompts.
3. A new teacher process in the original project received the amendment. All three requested review of the existing rule. The helper replayed the six saved examples, the new exception and a fresh final pair. All nine passed for each teacher. The revised rule `7ecdc695ba9ad0c2` went to three new student sessions.

This is a replication of [one public convention](transfer-scoped.json), using the [predeclared checks](transfer-native-protocol.md). It adds real teaching, review and exception dispatch to the [earlier transfer study](transfer.md). The [host harness](hosts-live.ts) supplies fixed acknowledgements on loopback. It exercises context delivery with synthetic messages. Draft authoring and coding-agent behavior remain separate questions. The fixture issued no PR commands or GitHub API calls.

## Run and reproduction

The trial started on 2026-12-17 at 18:13 UTC with package 0.12.0, Bun 1.4.4, Codex CLI 0.178.0-alpha.5, Claude Code 2.1.347 and Antigravity CLI 1.6.0. The packed archive SHA-256 was `ab0f44bc7341ece96fd1db75aaeadfd19754b66a8986e85cc1bc7f8a2a169008`. The public fixture fingerprint was `3310f82ffca5cbc3` and the protocol fingerprint was `84faf989822b7712`.

Gemini Decision 2 reported 36,672 input tokens over 126 logical requests, 12,224 tokens per pair. The [standard paid rate](pricing.md) gives an estimate of $0.0036672 for the recorded usage. Actual charges are unknown. The parent process holds the Gemini credential. Only public learning, scope, verification and match inputs reach the provider. Unrelated artifact, Stop and student feedback checks receive neutral local answers.

Run `bun --no-env-file evals/session/transfer-native.ts` to check the saved results offline. It compares each reviewed trace ID and verdict with the public labels, checks both rule fingerprints and verifies the match scores against the receipt counts.

A paid replication requires the [packed candidate and all three local CLIs](hosts.md#reproduce), a private environment file with `GEMINI_API_KEY` and a separate copy without the native observation file. Run `bun --env-file=/path/to/private.env evals/session/transfer-native.ts live` there. Keep the original public transfer plan available.
