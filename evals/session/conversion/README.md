# Converting instructions into session rules

The [agent helper](../../../session/guide.ts) accepts an authorized Markdown source or a pending learning proposal. The same [converter](../../../session/conversion.ts) builds branches, checks support and measures behavior. The coding agent supplies interpretations and labeled examples. Model scoring alone cannot decide what the user intended.

## Running a conversion

Send one JSON object per invocation on stdin to `bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/guide.js` from the project root. Each action requires `consent: true` for the selected sources and decision model. The existing single-passage review input remains available.

1. **Discover** instructions in named files. Include skill references explicitly. Discovery reads the adjacent skill header for scope. Headings supply context. Code fences, block quotes and front matter cannot become practices by themselves. Use `individual: true` to separate sentences on a line. Leave it out for the line inventory.

   ```json
   {"action":"discover","consent":true,"files":["AGENTS.md","skills/lint-anything/SKILL.md"],"individual":true}
   ```

   For session feedback, include `"proposals":["release-heading"]` with real proposal IDs from authorized live or historical learning. The original learner checks the human passage and records supporting incidents. The converter reads the stored principle, scope and examples. Pending feedback must satisfy the existing support and expiry checks and have no unresolved objections. The converter never grants access to session logs.

2. **Draft** a branch. Given a returned item, send `{action:"draft",consent:true,practices:[{source:item.source}]}` as JSON. The source includes a revision and either a file location or a proposal ID. Keep it unchanged. The default draft uses the passage, headings and scope. A coding agent can split obligations further, supply a narrower `body`, describe parent conditions in `path` and provide an explicit `match`, evidence scopes, applicability and enforcement guards and violation criteria. Identical parent paths share nodes. See [actual inputs](cases.ts).

   When the current turn alone determines applicability, a practice or path condition can specify `"matchWindow":"turn"`. All ancestors of a node with that setting must specify it too. See the [conversion comparison](findings/verify.ts) for a branch with this setting on both nodes.

3. **Check the source.** Drafting returns Markdown only for supported practices. A changed source requires rediscovery. A decision model checks the proposed text, scope and checks against the cited passage and context. An unsupported reading stays under review. Inspect source readings for conditional language and exceptions before continuing.

4. **Optimize and verify.** Submit `{action:"verify",consent:true,practice,examples,alternatives,final}`. The optional alternatives contain `matches` and `criteria` arrays. Use [labeled session examples](cases.ts), including a failure, a pass, a near miss and an exception. Existing session peers need saved examples. The helper compares peer decisions and disclosures, checks the selected wording against the source again and requires guidance before the verdict. The final examples need a fresh passing and failing pair and an unrelated case. Opening the panel consumes its fingerprints in the local cache even on failure. Use separate authors or frozen tasks to check independence. Fingerprints only guard against literal and cosmetic reuse.

5. **Test without the sources.** Keep the returned verification objects. In a disposable project with the same active rules and their examples, omit the cited originals, proposal files and any skill links. Submit `{action:"transfer",consent:true,verified:[firstResult,secondResult]}`. The helper checks for changed artifacts, changed peers and the presence of cited originals, then replays the branches together. It cannot detect every alternate copy available to a coding agent. Check real delivery separately with installed hooks and an isolated agent as in [run.ts](run.ts) and [native.ts](native.ts). A digest detects accidental edits. All results stay inactive.

## Measured results

The first pass of the line inventory evaluated 312 nonempty prose lines. Gemini Decision 2 identified 196 candidates, left 41 for review and skipped 75. Of the 196 automatic drafts, 195 passed the model's source check. [One passage](../../../skills/lint-anything/references/running.md#L36) stayed under review. The 195 drafts shared 44 routing conditions. This measures model agreement with the citations. There is no human gold label for every line. A passage can contain multiple practices or depend on another paragraph.

The updated inventory includes a second pass for operational definitions.

| Input | Candidates | Review | Skipped |
| --- | ---: | ---: | ---: |
| AGENTS.md | 21 | 2 | 4 |
| SKILL.md | 22 | 3 | 0 |
| Seven references | 153 | 49 | 58 |

That pass checks the remaining 116 passages for interpretations of tool outcomes. It marked 18 for review, including 13 previously skipped. The [review queue](review.json) records the source revision and line numbers of each unresolved passage. The table shows the updated totals of 196 candidates, 54 under review and 62 skipped. An unavailable second pass leaves affected passages under review with an explicit status. Discovery used 36 provider requests and 73,415 input tokens, including 10 requests and 19,339 tokens for interpretation. Source checks added 196 requests and 226,909 tokens. These counts exclude optimization, evaluation and coding-agent usage. Matching the source is insufficient for removal.

- [Nine separate prompts](contrast.ts) compared automatic drafts to agent-refined conditions for the install and dashboard commands. Automatic drafts got 6/9 exact, including two uncertain controls and one missing dashboard instruction among the three failures. The refined rules got 9/9, including both instructions on the combined request. This small comparison includes prompts from [earlier guide tasks](../guides/migration/remaining.ts) and [skill evaluations](../authoring-tree/progressive/stages-transfer.ts). Both arms used the same prompts. Changes include condition wording, scope and rule text, so the result cannot isolate any one factor.
- [Packaged replay](run.ts) verified those two written practices and a synthetic release-heading proposal with two historical sessions. The optimizer selected an alternate match for headings. With the originals absent, the combined graph passed the labeled traces. Installed hooks sent each expected practice, blocked each bad reply, credited each corrected reply and stayed quiet on all three unrelated controls. The historical fixture starts at the proposal boundary.
- [Native Codex](native.json) returned both commands and the greeting correctly with the static files and with the verified rules alone, 3/3 per arm. The model was gpt-6.3-astra. These tasks requested answers only. They do not establish execution or multi-turn equivalence. An [earlier comparison](restricted.json) prevented reading skill instructions with the shell, costing the static arm one answer. The corrected comparison allowed reading in both arms.

[Eight command and status practices](commands/README.md) now run in the project graph. The comparison includes native execution, multiple simultaneous rules, task changes and checks for learning regressions. The install command overlaps the earlier comparison.

[Three report interpretation practices](findings/README.md) cover the meaning of the printed reason, the check count and the presentation of passing items. The narrower interpretation of line 36 passed verification. A [separate lookup practice](lookup/README.md) now maps the printed rule name to its Markdown file, preserving subdirectories. [Finding diagnosis](diagnosis/README.md) covers the second part of line 36. It asks for a comparison between the flagged item and the requirement in the rule file.

**Retirement remains open.** The remaining practices need source review, explicit scope where headings are insufficient, fresh positive and negative examples, and paired native execution including multi-turn work. Retain both original files.

## Reproduce locally

Build and pack from the repository root first. The local suite includes these checks. The commands below reuse stored model decisions and native responses.

```sh
bun --no-env-file evals/session/conversion/inventory.ts
bun --no-env-file evals/session/conversion/extract.ts
bun --no-env-file evals/session/conversion/contrast.ts
bun --no-env-file evals/session/conversion/run.ts
bun --no-env-file evals/session/conversion/native.ts
```

For a paid replication in an isolated copy, preserve the old ledgers elsewhere, remove the copied response files and pass `live` after each script name with the configured key. Keep the expected outcomes for comparison. Run extraction before contrast and packaged verification before native execution. The native driver uses a local Codex login. Existing responses are reused by input hash.
