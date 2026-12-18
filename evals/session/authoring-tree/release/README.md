# Can the rule tree take over from the installed skill?

December 18, 2026 · AC 2.1, 3.1–3.2, 4.1 and 6.3 · Gemini Decision 2 · Claude Code 2.1.347 · Bun 1.4.4

**Keep the skill installed.** The [candidate](rules/) lost three required instructions on fresh requests relative to the [previous tree](../recursive/install.ts). In a separate learning trial a real helper confirmed that a candidate was ready for verification, yet the corresponding instruction never reached the agent. The [release criteria](protocol.md) require both paths to work.

Two independent reviewers inspected the existing implementation before any changes. They found stale promises of email and path filtering, missing guidance on the new event conditions, and example commands that ran in a shell but were invisible to hook matching. They then revised the 32 instruction bodies. The candidate keeps 32 routing conditions and uses ordinary session Markdown throughout. A separate author supplied and labeled fresh prompts without seeing the candidate's answers. A final reviewer independently reproduced the routing losses and the automatic agent's hook responses.

## What was delivered

[Independent requests and labels](holdout.json) · [Previous results](holdout-previous.json) · [Candidate results](holdout-candidate.json) · [Scores](holdout-scores.json)

| First prompt | Required instructions delivered | Tasks with every required instruction | Extra instructions | Unrelated prompts receiving guidance |
| --- | ---: | ---: | ---: | ---: |
| Previous tree | 10/14 | 9/12 | 7 | 0/4 |
| Candidate | 7/14 | 6/12 | 5 | 0/4 |

Each case measures complete bodies in the prompt response. Optional instructions count neither for nor against the result. Both arms use the same engine. This measures the cost of changing the hierarchy and its content together. It cannot measure what an agent would have done with a skill. The candidate did explain consent for expanding history access. The earlier tree's count credits selection even when its old text misrepresented redaction.

[Replaying the seven misses](omissions.ts) isolates the following causes.

| Request | What prevented delivery |
| --- | --- |
| Audio provider | Two root conditions scored 0.171 and 0.034, excluding both media and configuration guidance. |
| Repairing a session replay | File instructions ranked ahead of the relevant review instruction. It needed 1,580 characters with 1,526 left at selection time. |
| Distinguishing a calendar feature from a task for the agent, and retrying a lead | The questions described prior invitations or leads. Neither carried a live signal. The direct request condition was uncertain in both cases. |
| Reporting a failed upload | The timing instruction matched at 0.969. Compatibility scored 0.749 against the 0.8 threshold. |
| Explaining fix counts | Dashboard relevance scored 0.452. |

The candidate did not obtain blanket compatibility approval. The runtime therefore checked groups as needed. This accounted for **one** of the seven missing instructions. Lowering a single threshold or increasing the budget would leave other causes unresolved.

We used the original 24 tasks for development. Earlier variants delivered 23 and 22 of 27 required instructions with 7 and 10 extras respectively. The [frozen candidate](development-candidate.json) delivered 23/27 with 4 extras, covered 20/24 tasks completely, stayed quiet on 20/20 controls and reached 8/11 supplementary targets. The prior ranked graph delivered 24/27 with 12 extras. The development score cache includes intermediate decisions. Only the final development graph and its results are frozen. The holdout comparison uses a separate cache.

## Did a real coding agent execute the work?

[Native records](native.json) · [Runner](native.ts) · [Independent offline reconstruction](native-replay.ts)

Twelve isolated two-turn Claude Code sessions used claude-sonnet-5-5. We repeated the [original operation and permission checks](../recursive/native-protocol.md) with three operations and three controls per arm. The skill arm had the original packaged reference at commit `3e03bbe`. The automatic arm had no skill or reference files. The package's executables remained available. Gemini judged matching. Item results used the deterministic fixture. Learning and Stop were disabled in these particular sessions.

| Arm | On-time instructions | Verified commands | Both replies and all checks | Controls without execution |
| --- | ---: | ---: | ---: | ---: |
| Installed skill | 3/3 | 2/3 | 2/3 | 3/3 |
| Candidate | 3/3 | 3/3 | 2/3 | 3/3 |

Both agents ran scoring and a project scan correctly. The candidate ran both replay suites together and reported the correct result but its first reply failed the exact response check. The skill agent's replay attempt was denied. The skill was never loaded on two inspection controls, so those failed the runner's separate skill-delivery check despite correct behavior. Only the three operation cases contribute to the completion column. The automatic agent received no instructions on the three controls. Offline reconstruction reproduced all 84 automatic routing batches and three hook responses. This small repeat cannot establish superiority or cover other clients.

## Learning and release readiness

The [installed learning study](learning.md) used synthetic agent actions with real helper calls and Stop hooks. Separating preparation from review recovered the observed readiness failure. A [follow-up](linked.json) sent the preparation instruction at four successful simulated reports and stayed silent on six controls. The new branch has no independent whole-library evaluation. The missed invitations in mixed software requests remain open.

The production changes shorten the website setup prompt to 1,884 characters and give literal installed paths in the session, learning and tuning references. [Entry verification](entry.ts) confirmed receipt of the entire prompt on all three installed adapters and recognition of the five helpers in those references. The existing CLI comparison produced 21 identical runs. The installed host checks passed clean setup, upgrade, recovery and removal for Codex, Claude Code and Antigravity using recorded envelopes. These checks cover the retained installation. They do not establish desktop parity for skill replacement.

A release needs a new independent comparison after fixing delivery. It also needs a way to update the library without overwriting project files or duplicating guidance, and usable entry points for setup and history consent before hooks are trusted or when the model is unavailable. The [fixture installer](install.ts) only copies rules into empty temporary locations. The package does not install this graph.

## Offline reproduction

From the repository root with dependencies installed, run these commands. The routing and learning checks use saved Gemini responses. The native replay uses recorded agent events and starts no new agent.

```sh
bunx tsc --noEmit
bun run build
bun --no-env-file evals/session/cli.ts
bun --no-env-file evals/session/hosts.ts
d=evals/session/authoring-tree/release
(cd "$d" && shasum -a 256 -c freeze.sha256 && shasum -a 256 -c follow-up.sha256)
for check in entry routes omissions native-replay learning linked
do
  bun --no-env-file "$d/$check.ts" || exit 1
done
bun --no-env-file "$d/routes.ts" replay holdout
bun --no-env-file "$d/learning.ts" replay readiness
bun --no-env-file "$d/learning.ts" replay prepare
```

The earlier [full-reference study](../full/README.md) hashes every source document. Reproduce its original plans at `8a6e034`, before the references changed. Its results are separate from this comparison.

The archived follow-up runner at `df3eac1` had SHA-256 `0cbc21526941ea47a720027ebca1c8da5e9b8752dff2c26b8af906484067f508`. The current runner abstains on the [later reporting check](../progressive/reporting.md) to preserve the original trials. The updated manifest covers this replay adapter. Original prompts, scores and results are unchanged.
