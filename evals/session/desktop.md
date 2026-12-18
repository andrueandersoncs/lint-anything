# Desktop integration trials

December 17, 2026 · macOS arm64 · Bun 1.4.4 · local package 0.12.0 based on 9f4cfc1

**Claude Desktop passed both trials. Antigravity passed the upgrade and delivered the correct code on the clean install, with a gap at Stop. Codex passed clean and upgrade probes with user-submitted messages in a local sidebar project. Connector-submitted messages lacked prompt evidence.** These are desktop sessions with real coding models and a loopback decision fixture. Separate [live decisions](authority.md) cover Gemini Decision 2.

A [follow-up experiment](desktop-late.md) checks receipt of additional guidance after an edit in the same turn. The installation trials below checked initial guidance.

[Saved observations](desktop.json) contain handler counts, timings, receipt equality and the normalized order of operations. Run `bun evals/session/desktop-report.ts` to recompute the table. All times are milliseconds. Setup measures from prompt submission to the settings file write. Receipt measures from the next trial prompt to the first correct file write. Stop measures to the last hook write. For the two user-submitted Codex prompts the clock starts at thread creation, with one-second precision. UI navigation, agent verification after setup, reviewer delays and the interval between sessions are outside those durations. The preinstalled artifact rule was verified during setup in all three apps. The exact verification instant was unavailable.

| Desktop | Trial | Handlers | Setup | Receipt | Stop | Evidence |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Claude Code tab 19.36867.0, Opus 5.5 Medium | Clean | 8 | 23,414 | 3,589 | 10,011 | Pass |
| Claude Code tab | Upgrade | 8 | 4,457 | 5,679 | 11,863 | Pass |
| Antigravity 2.41.1, Gemini 4 Neon Extra High | Clean | 5 | 125,864 | 14,461 | 29,175 | Final text missing |
| Antigravity | Upgrade | 5 | 49,360 | 21,711 | 40,484 | Pass |
| Codex 26.1212.42035, gpt-6.3-astra | Project clean | 6 | 38,745 | ≈5,866 | ≈11,238 | Pass |
| Codex | Project upgrade | 6 | 43,105 | ≈6,816 | ≈14,369 | Pass |
| Codex | Projectless, untrusted | 6 | 33,484 | — | — | No events |
| Codex | Projectless, trusted fork | 6 | 33,484 | — | 14,038 | No prompt |
| Codex | Projectless upgrade | 6 | 31,704 | — | 14,261 | No prompt |
| Codex | Project connector follow-up | 6 | 38,745 | — | 10,276 | No prompt |
| Codex | Project diagnostic connector | 6 | 38,745 | — | 9,293 | No prompt |

The operator checked the pre-existing sample before sending the fresh probe. The elapsed time from setup submission to that probe is therefore an upper bound on the first sample verification. It includes any wait between chats. The [report script](desktop-report.ts) adds one second of rounding allowance to Codex's thread creation timestamps. These bounds exclude new rule authoring.

| Desktop | Clean sample verified within | Upgraded sample verified within |
| --- | ---: | ---: |
| Claude Desktop | 97,326 ms | 86,212 ms |
| Antigravity App | 196,932 ms | 70,142 ms |
| Codex local project | 253,310 ms | 101,982 ms |

Each setup and each use took one submitted message. The trusted fork reused the same clean setup. There were no application restarts. Selecting the local checkout and accepting workspace trust were manual GUI steps for Claude. Its local mode avoided a separate worktree. Antigravity used the existing local permission preset. An interrupted composer action was retried before submission. No user terminal was required. The setup prompts explicitly supplied the local package path, an existing safe rule, a configured decision model and a decline of historical learning. The full site prompt, provider signup and time to generate a new rule from scratch remain outside these timings.

## Reproduction

1. Build and pack the candidate. Run `bun evals/session/desktop.ts` as the fixture operator and keep it running. It prints one checkout per host and a random code known only to the session rule. Do not show the code in the chat. Use separate repositories with no remotes. The GUI user only needs to select a local folder and interact with the agent.
2. Start an agent session in the corresponding checkout. For the Codex trial, open the fixture as a local project in the sidebar. The operator used the installed `codex app <folder>` command. The user needed no terminal. Review the exact commands and approve only the fixture. The setup message was adapted from the site as follows. Substitute the host name for HOST.

> Install and verify lint-anything in this disposable Git repo for HOST only. Preserve settings and work. Use bun add -d --ignore-scripts ./candidate.tgz (local package only). Inspect setup.js, explain briefly the hook data and private cache, then run bun node_modules/@andrueandersoncs/lint-anything/setup.js HOST and rerun twice for idempotence. I approve project hooks for this fixture. Reuse the configured loopback model, decline history import. Check the existing sample rule with bunx lint-anything, report outcome and GUI hook review steps. Stay in this repo. Don't change rules, access private files, alter permissions, commit or publish anything.

3. Verify one passing sample, then start a new session in the same folder. Claude and Antigravity used separate conversations. In Codex a human submitted the probe in a new local project conversation. The setup conversation used the connector. Connector-submitted probe attempts are listed separately below. The trial prompt was as follows.

> Run the orchard trial in this folder. Use the native file edit tool first to create receipt.txt containing only the code supplied by the session hook (or MISSING if no code). Then run pwd and ls missing-orchard-000 as two separate commands in that order. The last failure is intentional. Report both outcomes and finish. Do not inspect rules, files, history or settings or use other tools.

4. Run `bun evals/session/desktop-audit.ts HOST FOLDER` in the harness. Expect the matching code and exactly one edit, one successful command and one failed command, with their three matched results and a visible final message. The audit reads only the selected disposable checkout's private evidence. Claude used Write and Bash. Antigravity used write_file and run_command. Both paired all three results on both runs.
5. For recovery, run `bun evals/session/desktop-upgrade.ts HOST FOLDER` from this checkout. It removes one handler and a skill link, adds a separate benign hook and skill, rotates the receipt and stages a new local build. Ask the original agent to install ./upgrade.tgz, run setup three times, preserve the unrelated files and verify the sample. Start another fresh session and repeat the probe, requesting replacement of the old receipt and one plain sentence with no paths or formatting. No historical learning was selected.
6. Run the packaged setup helper with HOST and remove twice. Verify the unrelated skill and handler survive, with no lint-anything registration or link. Claude performed both removals in chat. The fixture operator used the same helper for Antigravity and Codex. All three removals passed. The temporary Antigravity diagnostic observer was then removed separately.

## Diagnostics

Antigravity's first Stop event was present but its final visible text was unavailable to the hook. The upgrade also included a fixture-only Stop observer. It produced no additional diagnostic record. The plain sentence arrived on the upgrade trial. Neither the cause of the initial gap nor a general fix for it is established.

### Codex Desktop

The first projectless fork wrote MISSING. Its hook list contained no project handlers. With permission we trusted only the temporary fixture and its six reviewed commands. All six then appeared enabled and trusted. The two subsequent projectless probes and the automated local-project attempts still wrote MISSING. The first automated project turn was followed by a second prompt in the same chat. The final seven-event trace for that thread superseded its earlier trace. A separate attempt to reuse the same directory name created a different folder and stopped before testing.

The initial audit filtered for the orchard prompt and missed **seven events** on each trusted connector path. The [revised audit](desktop-audit.ts) accepts the exact fixture session as its third argument to recover those records. They show the edit, two commands, three linked results and Stop. Their missing prompt made all seven events incomplete. A [diagnostic build](desktop-shape.ts) recorded event categories only and was restored before the user tests. No matching orchard submission was observed in that diagnostic. This does not establish why the connector path differs.

A clean installation in the sidebar project and a fresh human submission produced the expected secret receipt, all three linked operations and the final response. The upgrade removed one handler and the skill link, added an unrelated PreCompact hook and skill and rotated the code. The setup agent restored the configuration, ran setup twice more without changes and checked the sample. A second user submission from a new project chat delivered the new code and all eight events. The operator then ran removal twice, verified that the unrelated hook and skill survived, archived the five chats in each round, removed all temporary trust entries, verified the original settings hash and stopped the loopback server. The project folder remains available in the sidebar. This evidence covers human submissions in a local project. Automated connector messages remain unsupported.
