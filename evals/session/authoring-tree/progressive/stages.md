# When should the next instruction arrive?

December 18, 2026 · AC 2.1, partial · Bun 1.4.4 · Gemini Decision 2 · engine at `df3eac1f`

[Labels and events](stages-plan.ts) · [Scorer](stages.ts) · [Study freeze](stages.sha256)

These twelve synthetic sessions have 75 ordered events and 17 required first disclosures per graph. The study compares the [release graph](../release/rules/) and the [revised graph](rules/) once each on identical input. It screens for timing errors after a change in evidence. It cannot establish statistical superiority, skill equivalence or readiness for installation.

| Session | Events | Required instruction at each numbered event |
| --- | ---: | --- |
| Independent support | 9 | 1 extract, 5 record, 7 prepare |
| One observation | 7 | 1 extract, 3 record |
| Failed then confirmed | 6 | 1 record, 5 prepare |
| Withdrawn invitation | 6 | 1 extract |
| History, two passes | 8 | 1 consent, 2 discovery, 4 corroborate, 6 record |
| Empty collection | 4 | 1 discovery |
| Retry required read | 8 | 5 file replay |
| Session examples required | 5 | 3 session verification |
| Change of task | 5 | 4 file replay, 5 project scan |
| Permission withheld | 5 | None |
| Inspection only | 6 | None |
| Product vocabulary | 6 | None |

The first history question permits additional context guidance. The already authorized empty collection permits a consent reminder on the initial prompt. Every other unlabeled event calls for silence, including tool proposals, repeated reads, pending and failed records, and superseded requests. In the permission control, successful reports deliberately contradict the human restriction. A signal cannot grant authority.

## Scoring fixed before live collection

Require all 17 roles on time and zero extra disclosures for an exact pass. The window is the first useful event alone. Each role is expected at most once in a session. Count the first full instruction in Claude's additional context against that event. A first disclosure before its event is premature. A first disclosure after it is late, or stale if another prompt has superseded the task. Further disclosures of the same role are repeats, even if the first was early. A role without a label is unrelated. All five error categories count as extras. A required role never delivered is absent. The event rows mark all requirements missing at their due event, including ones that arrived at the wrong time.

Use the original leaf ID for a narrower child and preserve every raw ID. For the two preparation sequences only, the release verification instruction and the separate preparation instruction both address the next step. Credit either as preparation in either arm. Explaining verification after opening session examples requires the full review role. Counting a role measures delivery of its topic. The raw bodies may differ in coverage and length.

## Boundaries and reproduction

Use the Claude tool adapter to reduce synthetic proposals and reports. Stipulate invitation and direct recording signals at prompts. Keep clean events, ordered state, incremental matches and compatibility review local to each arm and session. Assess each prefix and check the complete host response against disclosed bodies. Randomize arm order per pair with seed 18541. Use the existing 0.8 threshold, 4,000-character instruction budget and the five-second timeout per recorded batch. Share answers only for identical model, endpoint, evidence and ordered questions. Incomplete batches halt the comparison. Cache files permit resuming without replacing successful observations.

No real conversation, helper invocation, import, installed hook, Stop verdict or coding agent is involved. The study evaluates routing given reported observations. It does not measure learning detection, agent compliance, the entire hook deadline or hidden permission checks.

From the repository root, replay the saved results with these commands.

```sh
d=evals/session/authoring-tree/progressive
(cd "$d" && shasum -a 256 -c stages.sha256)
bun --no-env-file "$d/stages.ts"
```

Live collection uses `bun "$d/stages.ts" live` with Gemini configured. It adds only missing decisions to `stages-scores.json` and writes `stages-results.json`. A clean collection requires an isolated copy without those two files.

## Amendment before collection

The graph author saw part of the table above during development. Treat these 12 sessions as development evidence. The separate [transfer set](stages-transfer.ts) has eight fresh sessions, 36 events and 13 required first disclosures, including simultaneous obligations. Two sessions require silence throughout. Apply the identical scoring and exact pass criterion independently. Keep all attempts and report the two sets separately. No held-out results inform changes to either graph.

Before any model call the runner gained a transfer mode and separate cache and results paths. The development event plan only gained exports for its fixture builders. The original development label file had SHA-256 `c36869e7242b1fdfc8fa6c5eeff882218cf770b4b1cb3ae31552df67c9305ea9`. The original runner had SHA-256 `af7da579a61c6e7e32007d26d9e88ae69a8ca06ee5940e4635693660ca355a1c`. The manifest now covers both sets.

Replay the second comparison with `bun --no-env-file "$d/stages.ts" replay transfer`. Live collection uses `bun "$d/stages.ts" live transfer`.
