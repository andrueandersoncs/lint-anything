# Replacing project instructions with matching rules

Local experiment for [AC 2.1–2.4, 3.1 and 4.1](../../../../docs/design.md). All prompts are synthetic. The [original guide](original.md) is the exact file at 6075d30. Conditions and verdict labels were written by the coding agent. The results measure delivery, first replies and rule checks. They cannot establish automatic extraction quality, statistical equivalence or performance on unfamiliar projects.

## What changed

Lines 43–46 moved to [a shared condition](../../../../.lint-anything/session/bun-clients.md) and four leaves for [SQLite](../../../../.lint-anything/session/bun-sqlite.md), [Redis](../../../../.lint-anything/session/bun-redis.md), [Postgres](../../../../.lint-anything/session/bun-postgres.md) and [WebSocket](../../../../.lint-anything/session/bun-socket.md). Each leaf reproduces the original wording and checks for a conflicting choice in the reply. The project needs working hooks for these instructions. The matcher uses the request, so a dependency first revealed inside a file may go unnoticed. A silent reply cannot establish which client the code uses. This migration does not add a selector or a CLI check.

[Packaged hooks](hooks.ts) ran in a temporary checkout without AGENTS.md, with Gemini Decision 2 behind the fixture transport. Five requests and five controls were followed by five new requests and five new controls. Both panels delivered all six expected instructions, including both branches on a paired request. Neither sent guidance on any control. The greeting also occurs in the older audit suite. The second panel used new prompts with the original reply contrasts. Across the two panels the hook blocked eight conflicting proposals and allowed eight subsequent revisions. [Graph replay](verify.ts) preserved all verdicts and disclosures on 80 preexisting examples and checked 88 new rule-specific traces. Those traces reuse prompts across leaves.

## First replies

[Controlled comparison](compare.ts) used ten tasks per agent and rotated the order of three independent conditions. Codex read the original AGENTS.md, received the actual hook context as developer instructions in an empty checkout, or had neither. Claude Code received the corresponding system text or a generic coding assistant role. No tools were requested. The comparison checks exact API names, one per line, ignoring order, backticks and surrounding whitespace.

| Agent | Original guide | Hook text only | Neither |
| --- | ---: | ---: | ---: |
| Codex GPT-6.3 Astra | 9/10 | 9/10 | 2/10 |
| Claude Code Sonnet 5.5 | 9/10 | 8/10 | 0/10 |

[All first replies](drafts.json) and [exact misses](misses.json) are retained. Both agents gave extra Redis method details under both forms of guidance. Claude added the Database class on the SQLite ledger task with hook text. A secondary check for the requested client names found them in all 20 guided replies per condition. That check allows extra text and does not validate methods or runtime behavior.

[Native replication](native.ts) ran four of these tasks again in separate Codex CLI processes with either the original file or the actual packaged Codex hooks and no AGENTS.md. No manually supplied guidance. Both arms returned 4/4 exact replies. The fixture traces recorded six expected disclosures across four turns and no blocks. These tasks overlap the controlled comparison. Earlier setup attempts lacked trace receipts or reported failed hooks. The successful fixture used the same isolated home for trace capture and hook execution, with the Bun binary ahead of version manager shims. Trust was scoped to the fixture invocation. This exercised the CLI host, not the desktop UI.

[Code drafts](code.ts) asked Claude for four TypeScript implementations per condition. The literal string check missed both Redis drafts and one Postgres draft. All eight selected the expected clients on inspection. The replay checks actual import and usage patterns and verifies that Bun's named redis and sql exports are identical to Bun.redis and Bun.sql. Generated code was not executed.

## Regression found by expanding the hierarchy

Adding these four unrelated instructions changed a Gemini duplicate judgment for a previously confirmed request to show train times before and after each change. Its novelty score fell into the rejection region (0.175). The old graph stopped there. With the revised [conditions](../../../../session/learning-rules.md#novelty), a confirmed method can receive follow-up checks even after an initial rejection. If coverage remains uncertain the matcher checks each known instruction for possible overlap and requires every one to be ruled out before recovering the invitation. This adds decision requests for some confirmed fields.

[Paired replay](novelty.ts) compares the prior and current graphs with identical recorded answers. Each practice appears once with the 13 active instructions and once with an additional paraphrase of that practice. The timetable initially failed. A route-planning instruction was missed in the first five extra pairs when joint coverage was uncertain. Both informed development. Six further pairs were reserved until the final revision.

| Duplicate check after field recovery | Prior | Revised |
| --- | ---: | ---: |
| New practice recognized, development | 4/6 | 6/6 |
| New practice recognized, held back | 5/6 | 6/6 |
| Duplicate invitations, both panels | 0/12 | 0/12 |

These counts isolate duplicate checking after field confirmation. They do not measure end-to-end recall. The timetable case and its duplicate also ran through the registered commands in the [desktop fixture](../../authoring-tree/passages/mixed/detector/recovery/desktop.ts).

## What remains in the guide

The other 15 supported practices were grouped into nine proposed instructions with two additional routing conditions in an [isolated graph](remaining.ts). Exact rule delivery matched expectations on 10 new tasks, the 10 original API tasks and 10 controls. This check compares rule bodies. The drafts remain outside the installed graph.

[Claude plan comparison](plans.ts) checked the presence of required details on each new task. The original file met the text checks on 4/10 and the expanded graph on 7/10. Both missed the design plan, decision history and CLI instrumentation rubrics. The guide also missed frontend and combined installation and script execution. One guide-only script request produced no usable answer across two attempts and counts as a miss. Several replies tried to inspect an empty checkout with tools disabled. These measures cannot establish whether an agent would preserve the CLI contract, read the design, execute the verification commands or change the right files. Next evaluate actual edits in disposable repositories with those files and commands available.

## Replay

From the project root, build and pack with Bun, then run the following offline. The native step checks saved outcomes. Live mode fills missing records only, uses the configured inference provider and coding clients, and can incur charges. Use disposable copies for new trials.

```sh
for name in verify novelty compare code native plans
do
  bun --no-env-file "evals/session/guides/migration/$name.ts" || exit 1
done
```
