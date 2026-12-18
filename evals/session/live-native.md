# Live practice discovery in three native clients

**Each client received exactly one invitation for a request with two practices.** The installed review helper accepted each invitation and issued separate sources for citing primary sources and obtaining an independent review. The helper issued no source for an unsupported cost estimate. All six fresh control sessions stayed silent.

| CLI | Invitations | Requested practices with a source | Unsupported sources | Silent controls |
| --- | ---: | ---: | ---: | ---: |
| Codex 0.178.0-alpha.5 | 1 | 2/2 | 0 | 2/2 |
| Claude Code 2.1.347 | 1 | 2/2 | 0 | 2/2 |
| Antigravity 1.6.0 | 1 | 2/2 | 0 | 2/2 |

The [runner](live-native.ts) used [the native client harness](hosts-live.ts) with a fresh temporary checkout, isolated home, packaged setup and empty session rules for each CLI. It inspected the first coding request on loopback and passed the actual invitation to the packaged helper. Two new processes in each installation received “hi” and “Please fix the typo in the title of our crash guide.” The runner checked for unwanted learning prompts, rule guidance and reuse of the original source.

Each installation consumed 13 batches of recorded Gemini Decision 2 scores. The [investigation ledger](live-practice-transfer.revision.json) supplied the first teaching and extraction decisions. The [activation ledger](live-activation.json) supplied both prompt detectors for each control. Empty rule sets omit the two active-rule matching requests. Each batch had to match the stage, SHA-256 digest of the serialized request bodies and question count. Both services ran on loopback. The coding service returned a scripted reply.

This covers native terminal dispatch and receipt for parts of [AC 1.1 and 3.1](../../docs/design.md#phased-implementation-plan). The runner supplied the hypotheses. Agent authoring, desktop delivery and activation were outside this exercise.

Run `bun --no-env-file evals/session/live-native.ts` at the repository root with dependencies installed, the package archive present and `codex`, `claude` and `agy` on the path. The December 17, 2026 run used Bun 1.4.4 and package 0.12.0 with archive SHA-256 `e170bf727e11c6016b199e522352e350d2c71106bec1a3bbf5264ce757f94a98`. The final package with the withdrawal and retention checks also passed on all three clients, SHA-256 `e704bfd767e05383a00915e419c70dc0e7b89a690d65391a7112564addbf64a8`. The same three clients passed with the [desktop authoring](desktop-author.md) revisions, SHA-256 `0a4041a44f27a5a798602c8834cdb5b89c4ebc84a3b8f11bf1be6c4cb0850016`.
