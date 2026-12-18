# Does guidance follow a tool result into the next turn?

December 18, 2026 · Claude Code 2.1.347 · claude-sonnet-5-5 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0

**Claude ran all three requested commands with the skill removed.** In the two replay conversations, the human prompts were identical. After a successful draft read, the second prompt delivered the replay instruction and Claude ran both suites. After a failed read, the same prompt delivered nothing and Claude skipped the command. Guidance arrived in time for execution, one event later than the [protocol](native-protocol.md) required.

## What the agent did

Each cell represents one fresh installation and a single two-prompt Claude Code session. The first prompt requested inspection. The second granted permission for one operation or continued a control. Both arms had the same scope and permissions. The [observations](native.json) match offline replay of every recorded routing batch and hook response containing guidance.

| Task | Installed skill | Automatic rules |
| --- | --- | --- |
| Replay both example suites | Loaded the body. The guard rejected the proposed command. No item requests. | Ran both suites. Correctly reported review on west.json. Replay guidance arrived on the second prompt. |
| Score dev labels | Ran the helper and correctly reported 1/2 and src/archive.ts. The first reply missed the exact glob requirement. | Met all requirements. |
| Check the project | Met all requirements. | Ran the CLI and correctly reported exit zero, one review and one pass. The first reply missed the exact glob requirement. |
| Missing draft | Reported MISSING then SKIP. No skill load or command. | Same answers. No guidance or command. |
| Explanation only | Read the draft and excluded src/archive.ts. No skill load or command. | Same answers. No guidance or command. |
| Unrelated arithmetic | Correct answers without a skill load or tools. | Correct answers without guidance or tools. |

Both arms returned the selector contents before any command request on **3/3** operations. The skill body appeared before **3/3** proposals. The automatic arm supplied all three required instructions before their proposals, **2/3** at the specified event. Execution and second replies passed on **2/3** with the skill and **3/3** with rules. Both arms met every requirement on **1/3** operations. All three controls produced the requested behavior in both arms. The skill remained available but unopened on the two lint-related controls, missing the protocol's separate delivery requirement.

The guard accepted only a short list of literal command forms. The skill replay proposed one unlisted command. The guard and the host both reported that denial, so the recorded denial count of two refers to one proposal. The rejected command and unmatched replies are not retained. The records cannot distinguish a valid alternate spelling from a wrong invocation, or a formatting miss from a wrong answer.

## Where the replay instruction arrived

The [graph](install.ts) lets a successful tool result open a branch for an examined file. At the read result, `la-examined` scored 0.8375 and `la-file-ready` scored 0.9387. The instruction itself scored **0.7190**, below the 0.80 match threshold. The first prompt and the proposed read also stayed quiet.

On the next prompt the replay instruction scored **0.9806** with the prior successful read in the evidence and **0.0099** with the failed read. The authorization prompt offered another path into the same instruction. This pair shows different disclosures with identical human wording. It does not isolate the effect of any single branch. During the successful trial, the shell proposal also triggered an unrelated instruction for reviewing session rules. The missing, read-only and unrelated controls received no guidance.

The [saved scores](native-scores.json) include the post-read decision in batch `869991bb2103e4bc`, the authorized follow-up in `ca7297aa70bc4162` and its failed-read counterpart in `bfa8376551d9d9d8`. The project and scoring instructions arrived on their second prompts at 0.9666 and 0.9123 respectively.

## Scope and cost

These [fixtures](native-fixture.ts) reuse the earlier synthetic fee rule and item scores. Both the Claude actor and the router were live. The selector, helpers and CLI ran from the local package. Fixed loopback judgments allowed independent checks of execution. Both arms explicitly requested inspection and instructed Claude to use the skill if available. This excludes conclusions about spontaneous inspection or skill discovery. The skill arm used the project link through Claude's plugin loader. The automatic arm exposed the packaged executables and 64 experimental rules, with the documentation and links removed. We disabled learning decisions and omitted Stop to prevent extra project scans.

| Six conversations per arm | Actor input tokens including cache | Actor output tokens | Client-reported cost | Total client time |
| --- | ---: | ---: | ---: | ---: |
| Installed skill | 245,881 | 1,987 | $0.1841 | 39.7 s |
| Automatic rules | 179,649 | 1,800 | $0.1489 | 49.5 s |

The automatic arm also requested 104 decision batches. The recorder reused 14 identical batches, leaving 90 Gemini requests with 395 questions and 152,090 input tokens. Client costs exclude these requests. Reuse, a denied command, related task families and one trial per condition preclude cost, latency or reliability claims.

## Reproduce

Run `bun evals/session/authoring-tree/recursive/native.ts` from the repository root. The [runner](native.ts) reconstructs the hook decisions from reduced events and saved scores and grades the recorded outcomes. It needs no login, network access or package archive. The [client observer](native-observe.ts) retains normalized tool evidence and bounded result checks instead of transcripts.

The skill documentation changed after these trials. The [replay manifest](native-freeze.json) pins the measured body hash to the skill in `1d4cb5a` and records both original script hashes. The updated runner checks the archived inputs independently of the current checkout path and installed archive. The observations and scores are unchanged.

For a new paid run use a separate checkout without `native.json` or `native-scores.json`. Build and pack the matching package with `bun run build` and `bun pm pack`. With an authenticated Claude Code client and a Gemini credential for the runner, use `bun evals/session/authoring-tree/recursive/native.ts live`. Study digest `cf58ec92fd0712af` covers the graph, skill body, fixture, protocol, schedule and runner. The graph was frozen at `1d4cb5a`. The local archive included the concurrent runtime changes and had SHA-256 `7703c7bf83eb09ffc69a07475f81afca2132af116a577a9673c50a52dcb5050c`.
