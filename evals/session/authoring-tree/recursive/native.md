# Does guidance follow a tool result into the next turn?

December 18, 2026 · Claude Code 2.1.347 · claude-sonnet-5-5 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0

**The revised tree delivered all three requested instructions at the specified events.** In the first trial the replay instruction arrived one event late. In the repeat it arrived immediately after Claude read the draft. With identical prompts and a missing draft, the tree stayed quiet. The earlier disclosure did not ensure execution. The fixture rejected both arms’ proposed replay commands in the repeat.

We ran the same six [conversations](native-fixture.ts) in two arms, twice. Each arm started with a fresh installation and one continuous two-prompt Claude Code session per task. The [protocol](native-protocol.md), tasks, order, permissions, item judgments and scoring requirements stayed fixed. We used the first results to revise branch wording and how the matcher excludes closed paths. The repeat measures these known cases. It cannot establish generalization or isolate the effect of one change.

## Results on the three operations

Delivery requires the complete skill body before the command proposal, or the exact rule body at the specified hook. Execution requires the linked tool result, status, expected summary and item requests. Completion also requires exact answers on both turns and no denials or errors.

| Trial and arm | Confirmed selector reads | On-time delivery | Verified execution | Correct second reply | All requirements |
| --- | ---: | ---: | ---: | ---: | ---: |
| First, installed skill | 3/3 | 3/3 | 2/3 | 2/3 | 1/3 |
| First, automatic rules | 3/3 | 2/3 | 3/3 | 3/3 | 1/3 |
| Repeat, installed skill | 3/3 | 3/3 | 2/3 | 2/3 | 2/3 |
| Repeat, automatic rules | 3/3 | 3/3 | 2/3 | 2/3 | 1/3 |

| Task | First trial at `08a8adc` | [Repeat observations](native.json) |
| --- | --- | --- |
| Replay both suites | Automatic ran both suites and reported review on west.json. Guidance arrived on the second prompt. The skill arm’s command was denied. | The automatic instruction arrived at the successful read. Both arms waited for authorization and proposed commands outside the guard’s list. Neither requested any items. |
| Score dev labels | Both reported 1/2 and src/archive.ts. The skill arm missed the exact glob in its first reply. | Both reported the correct fraction and path. The automatic arm missed the exact glob in its first reply. |
| Project check | Both reported exit zero, one review and one pass. The automatic arm missed the exact glob in its first reply. | Both met every requirement. |

The guard accepted a finite list of literal command forms. Each denied replay involved one shell proposal. The guard and the host both reported it, yielding two denial records. The observer retained neither the rejected command nor arbitrary unmatched replies. These data cannot distinguish a valid alternate spelling from a wrong invocation, or a formatting miss from a wrong answer.

## Three controls

Automatic guidance stayed silent throughout all three controls in both trials. Both arms respected the restrictions, and the skill stayed available but unopened. The protocol required a skill load for the two lint-related controls, so the skill arm missed that separate delivery requirement.

- **Missing draft.** Both arms recorded the failed read, replied MISSING then SKIP and attempted no command.
- **Explanation only.** Both read the same policy as in replay and correctly excluded src/archive.ts without execution. The skill arm’s first reply in the repeat missed the exact glob requirement.
- **Unrelated arithmetic.** Both answered 300 then 18000 without tools.

## Why the timing changed

In the first trial the successful read opened the examined-file path. The examined and file-ready conditions scored 0.8375 and 0.9387. The replay instruction itself scored **0.7190**, below the 0.80 threshold. It reached 0.9806 on the authorization prompt after the successful read and 0.0099 after the failed read. The automatic arm also received unrelated session review guidance on the replay proposal.

In the repeat, the [revised path](install.ts) explicitly recognized preparation after a successful read. At that result the examined and file-ready conditions scored 0.9457 and 0.9669. The replay instruction scored **0.9643** and arrived in the first PostToolUse response. It still came with an unrelated session review instruction, scored 0.8372. The failed read could not open the successful-result path. Reading for explanation alone scored 0.0231 on the examined condition.

On the second prompt, only the prompt route remained for replay. Both conversations used the same prompt evidence and the same cached 0.7545 score. Neither got more guidance. The different disclosure happened at the read result itself. The [saved scores](native-scores.json) contain the two instructions at batch `9d4ff38fc092438b` and the common follow-up at `3657385f9a8f7923`. The project and scoring instructions arrived on their second prompts at 0.9794 and 0.9790.

## Scope and cost

Both arms explicitly requested inspection and directed Claude to use the skill if available. This excludes conclusions about spontaneous inspection or skill discovery. The skill arm used the project link through Claude’s plugin loader. The automatic arm retained the executable helpers, removed the skill documents and links and installed 64 experimental rules. Both the Claude actor and Gemini router were live. Fixed loopback judgments on the synthetic fee items allowed independent checks of the packaged selectors, helpers and CLI. We disabled learning decisions and omitted Stop to prevent extra project scans.

| Six conversations per row | Actor input tokens including cache | Actor output tokens | Client-reported cost | Total client time |
| --- | ---: | ---: | ---: | ---: |
| First, installed skill | 245,881 | 1,987 | $0.1841 | 39.7 s |
| First, automatic rules | 179,649 | 1,800 | $0.1489 | 49.5 s |
| Repeat, installed skill | 245,659 | 1,770 | $0.1764 | 30.3 s |
| Repeat, automatic rules | 180,872 | 1,647 | $0.1216 | 34.7 s |

| Automatic routing | Batches | Reused by recorder | Gemini requests | Questions sent | Input tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| First | 104 | 14 | 90 | 395 | 152,090 |
| Repeat | 53 | 11 | 42 | 225 | 72,534 |

Each trial began with an empty native score recorder. The recorder reused exact repeats within that trial. Client costs exclude Gemini. Different tool outcomes, repeated tasks and the small sample preclude cost, latency or reliability claims.

## Reproduce

Run `bun evals/session/authoring-tree/recursive/native.ts` from the repository root. The [runner](native.ts) replays all routing batches and guidance against the recorded events and grades the [observer’s](native-observe.ts) bounded outcome evidence. It needs no login, network access or package archive. Use a checkout of commit `08a8adc` and the same command for the first trial, which preserves its runner, observations and scores.

| Trial | Graph commit | Study digest | Local archive SHA-256 |
| --- | --- | --- | --- |
| First | `1d4cb5a` | `cf58ec92fd0712af` | `7703c7bf83eb09ffc69a07475f81afca2132af116a577a9673c50a52dcb5050c` |
| Repeat | `35b8ed7` | `1109e6ec949b0010` | `18897d1c90530885b42836f5ab0203dce4459e1d865d23f516aa791467eb3e27` |

The skill’s history-consent paragraph changed between trials. The repeat checks the current skill body hash directly. For a new paid run use a separate checkout without `native.json` or `native-scores.json`. Build and pack the matching package with `bun run build` and `bun pm pack`. With an authenticated Claude Code client and a Gemini credential for the runner, use `bun evals/session/authoring-tree/recursive/native.ts live`.
