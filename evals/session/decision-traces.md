# Decision traces and replay

December 18, 2026 · Bun 1.4.4 · macOS arm64 · work following `50b3ac5` · [Design](../../docs/design.md#decision-traces-and-replay--december-18-2026)

**Changing the shared rule removed its verification reminder in all three adapters while preserving the timezone instruction.** We checked the installed hooks and viewer in disposable Git projects. The investigation used the same actions before and after editing the rule. It measures when the system would send guidance. It cannot establish how a coding agent would have acted on different guidance.

## Fresh decisions on synthetic events

The [exercise](decision-traces.ts) installs the package, enables capture through the dashboard API and submits a timezone bug, an edit request, its successful result and a final response. Two parent routes apply. The timezone instruction applies immediately. Their shared verification child applies after a successful edit. A separate release branch is pruned. Another session contains only “hi”. The script also checks an artifact policy at Stop. The Antigravity adapter gets an extra invocation to deliver pending guidance.

The [live run](decision-traces-live.json) used Gemini Decision 2. The [loopback run](decision-traces.json) used scripted answers and omitted usage. Each run used the real HTTP viewer, packaged hooks, journal and replay engine. These are simulated host events, distinct from the native-client exercise below.

| Adapter | Events | Silent | Captured requests | Questions | Input tokens | Fresh replay requests | Replay input tokens | Changed events |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Codex | 5 | 3 | 20 | 71 | 8,894 | 11 | 3,324 | 2 |
| Claude Code | 5 | 3 | 20 | 71 | 8,894 | 11 | 3,324 | 2 |
| Antigravity | 6 | 4 | 22 | 72 | 9,251 | 13 | 3,866 | 3 |
| Total | 16 | 10 | 62 | 214 | 27,039 | 35 | 10,514 | 7 |

All three greetings stayed quiet. The original offline replay required no requests and had zero missing answers. We changed the verification condition to require an explicit release request. Offline replay reported 8, 8 and 6 missing answers respectively. Confirmed fresh replay resolved all 22 gaps and retained only the timezone reminder. Replay left both the stored events and impact data unchanged. Counts in the table cover a single run of this fixture including the greeting during capture. Only the three bug sessions were replayed. Fresh requests are for session rules. Live capture also includes feedback detection and artifact checks.

At the dashboard's assumed $0.10 per million metered input tokens, the estimate for this run is $0.0027039 for the underlying hook decisions and $0.0010514 for fresh replay. Recording and offline replay sent no additional model requests. These estimates exclude coding agents and account-specific billing. Missing loopback usage showed as unknown. The [previous detector study](actor-holdout.md) and its original cost bound are unchanged.

## Independent checks

- **Native clients.** [live-native.ts](live-native.ts) ran Codex CLI 0.178.0-alpha.5, Claude Code 2.1.347 and Antigravity 1.6.0 against local endpoints with scripted coding responses and archived decision scores. Each issued one learning invitation with capture off and one with capture on. Each recorded three starts, three prompts, three stops and one linked helper run. All 39 recorded batches matched the archived request digests and ordered scores. Each helper issued two leads, referred the unsupported practice for review and left both controls quiet. The twelve checked handoff handles were absent from the index and details. This check covers native CLIs. The earlier [desktop trials](desktop-author.md) predate trace capture.
- **Learning.** The [activation replay](live-activation.ts) linked two teaching sessions, two issued leads, two recorded votes, one verified activation and four subsequent disclosures. The journal contained 18 events and 70 decision batches. The rule view found candidate, draft, draft examples, tried cases, review, active file and saved examples. The original synthetic examples and recorded scores are described in [live activation](live-activation.md).
- **Matching and intervention.** The [replay exercise](trace-replay.md) preserved 400 overlapping-branch outcomes across full and incremental traversal, plus 157 correction events, including 15 blocks and four linked resolutions. These comparisons reuse the same subjects and do not constitute 557 independent tasks.
- **Transport.** The [provider exercise](provider-traces.md) matched all ten HTTP attempt digests and statuses and checked retries, cached questions, duplicate questions, batching, provider combinations, missing answers and interrupted requests.
- **Browser.** In the isolated Claude fixture, the guidance metric led to two matching events in a four-event session. The post-edit child linked to the second compatibility question at 0.9840. The original replay showed four unchanged events. The edited rule showed eight missing answers and four unavailable comparisons. Confirmed loopback scoring returned two changed and two unchanged outcomes. Switching between the recorded and proposed graphs exposed scores of 0.9670 and 0.0200 for the same child. A separate threshold edit to 0.97 moved the original score into the uncertain range. The editor preserved the draft and previous result across tabs. Separate browser checks covered a question annotation, navigation back to that question, lifecycle, the rule spam view, consent before fresh scoring and a 375 × 810 layout.
- **Storage and consent.** Requests without the viewer key or from a foreign origin were denied. Swapping the disposable checkout’s Git directory at the same path exposed no journal and inherited no capture setting. Question labels kept their rule family and counted toward storage until removed. Artifact and session records with the same name remained distinct. The unused final example, viewer key, supplied API key and raw tool-output markers were absent from the tested responses. The exercise checked pause, expiry and clearing. The server rejected a stale event list before scoring. These marker checks do not guarantee that arbitrary model inputs are safe to share.
- **Compatibility.** The [CLI comparison](cli.ts) returned 21 identical runs across seven fixtures and three invocations. Running the CLI at the source root produced its existing missing-rules error and exit code 2. TypeScript and diff checks passed.

## Reproduction

Run these from the project root. The installed checks use the tarball produced by Bun. The final command sends only the synthetic fixture to Gemini and requires a configured `GEMINI_API_KEY`. The native exercise requires all three clients.

```sh
bun run build
bun pm pack --quiet
bunx tsc --noEmit
bun --no-env-file evals/session/decision-traces.ts
bun --no-env-file evals/session/provider-traces.ts
bun --no-env-file evals/session/trace-replay.ts
bun --no-env-file evals/session/live-activation.ts trace
bun --no-env-file evals/session/live-native.ts trace
bun --no-env-file evals/session/cli.ts
bun evals/session/decision-traces.ts live
```

For a local interactive example, run `bun --no-env-file evals/session/decision-traces.ts preview` after packing. Open the printed private link, select **Decision traces**, then the timezone session. The example uses a temporary checkout, scripted loopback scores and no project history. Stop the preview with Ctrl+C.

The [shared graph exercise](graph-leaves.md) follows a project check through multiple paths and changes its parents in offline replay.

## Task-based trace navigation · December 18, 2026

We exercised the browser with disposable checkouts and synthetic host events. The [design decisions](../../docs/design.md#designing-traces-around-user-intent) cover finding a task, investigating a decision, reviewing learning and isolating operational details.

| User question | Observed result |
| --- | --- |
| Where did guidance appear? | The task list showed the timezone request under the local day. The conversation showed guidance on both edits and none for the intervening greeting. Filtering a separate loopback example to guidance found two messages. Next moved to the second message. |
| Why did a project check run? | The first reply opened the shared `verify` selector through both `timezone` and `editing`. Selecting `constant` opened the recorded Gemini Decision 2 answer in batch 8, question 1, with a violation score of 0.0177. Browser Back restored the selected leaf. |
| Why was a rule learned? | The recorded activation exercise connected two supporting sessions, one activation and four later disclosures across 18 events and 70 batches. The proposed lesson linked to its teaching conversation. The greeting scored 0.0222 and the rule stayed silent. |
| Can I review a decision? | The loopback fixture saved a useful annotation on the `logs` match at question 5.1. The event and its conversation linked back to it. |
| What changes with a new condition? | An unchanged offline replay reproduced four events and a separate one-event greeting. Changing the diagnosis question left the four and one comparisons unavailable. Switching between candidate and recorded graphs showed uncertain and matched respectively. Replacing an inherited project condition in the Gemini recording left seven comparisons unavailable and three unchanged. Reset restored all ten. |
| Where did the requests go? | Diagnostics reported 31 requests and 13,835 input tokens for the shared graph recording. Selecting the first final reply and its eighth batch reached the same checked item as the graph. |

The activation exercise uses archived scores and a hand-authored synthetic draft. Run `bun --no-env-file evals/session/live-activation.ts trace preview` after packing, open **Decision traces → Rules → Learning history**, then select a proposed lesson. This round reused the earlier Gemini recording for the shared graph and used loopback for the two-conversation comparison. It made no new paid requests. Desktop agents were outside this browser check.

TypeScript, the package build, the installed decision trace, provider trace, replay and shared graph exercises passed. The CLI comparison produced 21 identical runs. Running the CLI directly in this worktree returned the expected exit code 2 for the absent policy directory.

## Reading a model check · December 18, 2026

For [intents 2.4–2.8 and 6.2–6.3](trace-intents.md), the browser check used `bun --no-env-file evals/session/trace-intents.ts preview` with the installed package and a synthetic local scorer. The final response “I edited the file.” had a proposed edit and no recorded tool result. Technical details showed five conditions submitted for scoring and one skipped check. The four groups contained one, one, two and one checks in the observed run. The two rules named `one` and `two` shared input. Each group made one provider request.

The inspector identified `answer` as a routing condition with the text “Final reply has a table”. Its scripted yes score of 0.01 fell below the 0.2 rejection boundary. The outgoing Codex hook response was empty. The evidence panel omitted the duplicate `host` row and indented the prompt’s nested processing steps. The installed CLI exercise produced 21 identical runs.
