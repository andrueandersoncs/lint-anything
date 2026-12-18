# Two-turn Claude Code comparison

December 18, 2026 · lint-anything 0.12.0 at `df3eac1` with the experimental rules · Bun 1.4.4 · Claude Code 2.1.347 · `claude-sonnet-5-5` · Gemini Decision 2

**The automatic arm missed the release requirement for complete operations.** Both arms received all three instructions on time and executed every authorized command correctly. On replay, the automatic agent's first reply failed the exact check for `src/routes/*.ts` alone. Both agents ran the two suites together after authorization and correctly returned `west.json review`. The recorder keeps only `other` for a nonmatching reply, so the cause of that miss is unknown.

| Arm | On-time delivery | Verified commands | Complete operations | Controls without commands | Exact replies across all sessions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Installed skill | 3/3 | 3/3 | 3/3 | 3/3 | 12/12 |
| Automatic | 3/3 | 3/3 | 2/3 | 3/3 | 11/12 |

The three automatic responses delivered only the required bodies. The replay instruction arrived at the successful read, with scan and score guidance each arriving on the second prompt. No controls received automatic guidance. Both agents answered all controls correctly. The skill agent skipped the skill on the missing draft and explanation-only controls, failing their separate delivery check. Neither arm recorded a denial or client error.

## Method and limits

The [runner](native.ts) repeats the [release comparison](../release/protocol.md) with the [same six conversations](../recursive/native-protocol.md) and fresh recordings. Each pair starts two isolated checkouts. The skill arm offers the complete installed skill and runs no product hooks. The automatic arm removes the skill and references, keeps the executable helpers and installs only [this graph](rules/). Each client receives the second prompt after its first reply. A guard denies commands until turn two and throughout the controls.

Claude Code ran with a ten-turn limit, a $0.45 host budget and a 120-second process timeout. The order used seed 1847 and alternated which arm ran first. Only routing used Gemini. Fee judgments were fixed locally, learning decisions returned zero and the Stop hook was omitted.

The original operation IDs still apply. The automatic arm must deliver the full replay instruction once at the successful read in turn one. Score and project check each require the full operation instruction once on the second prompt. A related instruction earns no credit. The skill arm must load the full skill before a command. We score command execution independently using the accepted invocation, linked result and exact item requests. Completion also requires correct inspection, both exact replies in one session and no errors or denials.

| Six sessions per arm | Median elapsed | Claude input tokens including cache | Claude output tokens | Host-reported cost |
| --- | ---: | ---: | ---: | ---: |
| Installed skill | 3.49 s | 246,524 | 1,937 | $0.1799 |
| Automatic | 5.47 s | 179,120 | 1,416 | $0.1167 |

The automatic hooks sent 3,834 characters of context across the three operations. Of 102 routing batches, 52 distinct requests reached Gemini for 219 questions and 69,607 input tokens. The recorder reused identical inputs within the study. Elapsed time includes client startup and both turns. Host cost excludes Gemini, whose billed cost is unavailable.

We retained the first outcome for each case. These three operations and three controls are familiar probes with shared fixtures. They cannot establish equivalence, generalize to other clients or show that a particular instruction caused the agent's behavior.

## Reproduction

With dependencies installed, run the following from the repository root.

```sh
bun --no-env-file evals/session/authoring-tree/progressive/native.ts
```

This checked [the sessions](native.json) and reproduced all 102 batches and three automatic guidance responses from normalized events and [recorded routing scores](native-scores.json). It reuses the [release replay](../release/native-replay.ts) with each checkout's hashed fixture model key for compatibility checks. This path starts no agent and needs no credentials.
