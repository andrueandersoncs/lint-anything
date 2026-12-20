# From AGENTS.md to situational guidance

Local development experiment for [AC 2.1–2.4 and 4.1](../../../docs/design.md). Gemini Decision 2 judged proposals and synthetic conversations. The coding agent read the guide, proposed the practices, reviewed their scope and wrote the rule. The model never grants permission to change files. This experiment measures the checks on those proposals. It cannot estimate how many directives an agent would discover unaided.

## What the guide says

The [source evaluation](source.ts) checks one proposal per exact passage in [the original project guide](migration/original.md). The same passage can support multiple practices. A positive result establishes textual support only. Four of the 24 proposals have since moved to active rules. See the [paired migration study](migration/README.md).

| Source | Candidates | Next check |
| --- | ---: | --- |
| Product design | 4 | Review design decisions, preserve wording and history, record results. A file read alone cannot establish understanding. |
| CLI contract | 4 | Compare arguments, output, side effects and evaluation instrumentation. Keep explicit authorization requirements in force. The 21 CLI comparisons cover part of this. |
| Bun tooling | 6 | Check script execution, builds, installation, package scripts, package execution and dotenv. Some shell commands reduce to a generic operation. |
| API choices | 7 | Check imports and call sites for HTTP, SQLite, Redis, Postgres, WebSockets, file access and process execution. Preserve preferences as preferences. |
| Testing | 2 | Distinguish adding unit tests from running checks. A type check and CLI run require outcomes. |
| Frontend | 1 | Check HTML imports and the server used for frontend work. |

Code samples provide context. The general admonition to do the work lacks a reliable verdict. The guide also points to other documents. The inventory covers this file only. Nested overrides and conflicts need review before activation.

| Same 24 proposals | Supported | Incorrect proposals accepted out of 4 |
| --- | ---: | ---: |
| Existing paraphrase questions | 16 | 0 |
| First guide wording | 10 | 0 |
| Positive scope wording | 8 | 0 |
| [Concrete extra obligation](../../../session/guide-rules.md) | 19 | 0 |

The last version recovered decision history, bundling, package execution and Postgres. It lost the Express prohibition. Script execution, dotenv, file access and process execution stayed uncertain. The four negative examples reverse instructions, generalize the CLI restriction or convert a preference into a ban. On two additional passages the final graph accepted both faithful proposals and held back both overreaches. These are small, author-labeled checks. No claim of generalization or superiority follows.

## What changed in our checkout

The [retired paragraph](retired.md) comes from AGENTS.md at f8cbf57. An audit on every turn was too broad. The [replacement](../../../.lint-anything/session/development-audit.md) covers work on hooks, learning and evaluation behavior. Its guidance includes collecting completed background jobs and checking the live trace. A shortened summary and the standalone command both needed review. The scoped proposal with the exact command passed. Extending it to greetings failed. The installed helper rejected stale and partial lines.

The hook sees a generic shell command for this particular script. The final check can catch explicitly skipping the audit or claiming live success from isolated tests. It cannot prove the audit ran. Silence can pass the reporting check. The development installation requires working hooks for delivery. This repository-specific rule is outside the package's default rule set.

[Replay](run.ts) checks 25 distinct prompts with eight expected disclosures, 17 expected silences and 12 labeled replies. The [packaged Codex commands](installed.ts) ran on 15 of those prompts in an isolated checkout without AGENTS.md. They delivered the rule on all five relevant prompts, stayed quiet on ten controls, blocked four misleading reports and allowed the four revisions. The final unused panel before measurement contained one scoring change, two unrelated requests and two reports. Earlier panels were used for tuning. A five-second model timeout interrupted one development run. A retry completed the missing request. Timing reliability remains unqualified.

The initial harness asked about compatibility with the prompt and every peer together. That suppressed guidance on a learning detector fix. The deployed matcher evaluates compatibility between rules separately. The saved replay uses that same review path. Earlier wordings missed a scoped report about a live check and a misleading claim about a sandbox. Both are regression cases. [Peer comparisons](peers.ts) preserve all 48 saved examples across eight earlier rules, including their disclosures. The historical evaluation study still uses the 11-node graph it measured. The development audit study preserves the 12 nodes it measured. The new migration study tests the full 17-node graph. The automated desktop fixtures exercise registered commands on synthetic input. They do not drive the desktop UI or demonstrate that a coding agent followed the instruction.

## Reproduce locally

After building and packing, run `bun --no-env-file evals/session/guides/run.ts`. Offline checks use stored scores and reject unknown requests. The existing [local runner](../regression/local.ts) builds and packs in an isolated checkout. The live evaluation mode fills missing requests and can incur charges. Never substitute private conversation content for the public fixtures.
