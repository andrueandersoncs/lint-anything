# Live learning and multiple subjects in one prompt

December 19, 2026 · AC 3.1, 5.1–5.2 · Local Gemini Decision 2 checks

## Did the desktop thread invoke learning?

The existing desktop conversation had zero retained events in its checkout at the beginning and end of the investigation. Capture was enabled. The local Codex configuration listed all six project hooks as trusted. The conversation predates installation. There was no trace showing that this running conversation loaded the new hooks. The data do not identify a specific desktop failure.

Run `bun --no-env-file evals/session/regression/current-thread.ts` inside a Codex conversation. This local diagnostic reports counts only. It filters the checkout's private journal by the current thread's hashed session ID and exits 1 without a retained prompt. A new prompt may have no invitation even with working hooks. The check is deliberately outside the offline suite.

Two new ephemeral Codex CLI sessions in the same worktree recorded 3 and 17 events, respectively. Both included startup, a prompt and a stop. One offered a practice. The read-only test client denied the subsequent helper commands. A separate installed-helper trial in an isolated checkout verified that a synthetic measurement practice could be extracted and recorded as inactive. An earlier paraphrase introduced an ordering requirement and failed the observation check. We removed the extra ordering language and narrowed the scope. No synthetic practice was activated.

## Manual replay

The installed prompt hook was invoked explicitly in a disposable checkout with a different session ID. The earlier annotated message yielded one selection and a practice invitation. The later message retained three selections and yielded no invitation. A proposed practice about unfinished work received support above 0.93. Five different descriptions of the situation produced scope scores between 0.632 and 0.774. None cleared 0.8. The proposal stayed in review. A separate local-checks suggestion also lacked sufficient support. The private exchanges and handles are omitted from this repository.

In an isolated model comparison, holding one narrow situation fixed, the scope score rose from 0.714 to 0.916 when given just the request without the unrelated annotation. Removing the annotation from the entire hook had a different effect. The practice detector then gave 0.744 and the hook sent no invitation. These are distinct decisions. Dropping annotations loses useful information.

## Synthetic scope study

Each panel has 12 relevant situations and 12 near misses from a separate Codex author. Each cell gives relevant situations accepted and unrelated situations accepted. A scope decision alone can never activate a rule. Other learning safeguards remain necessary.

| Rendering | Development | First confirmation | Reserved refusals |
| --- | --- | --- | --- |
| Existing question on the complete prompt | 9 / 0 | 6 / 0 | 9 / 1 |
| Separate free text from comments | 12 / 0 | 12 / 1 | 12 / 2 |
| Also require explicit confirmation from comments | 11 / 0 | 9 / 0 | 12 / 2 |

Broadening the original question recovered three cases but accepted a production migration and a ranking change when the user requested review and testing. Two stricter formulations lost five and three previously correct cases. Separating the fields missed a refusal on the first confirmation. Requiring another affirmative judgment lost a genuine request that also declined a different action. Neither revision qualifies. The last panel was run for diagnosis after the failures. It supplies no release approval.

[Protocol](protocol.md) · [Variants](variants.ts) · [Results by example](fields-confirm.json)

Run `bun --no-env-file evals/session/authoring-tree/annotations/run.ts` from the repository root. The strict command exits 1 for the failed proposals. Adding `reproduce` checks the exact recorded decisions without demanding that rejected experiments pass. The next useful experiment is to link each proposed practice to the specific human clause supporting it and retain the entire exchange for checking restrictions and contrary evidence.
