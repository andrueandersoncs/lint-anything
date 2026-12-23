# Which shortcuts can change what the agent learns?

The [earlier audit](graph-maintenance.md#what-punctuation-can-establish) removed sentence counting from graph repair. Two other decisions deserve attention. A space after a semicolon can decide whether the learner even tries to isolate an instruction. A shared passage of 16 words can prevent an independent observation from counting. Both affect the evidence reaching review.

This audit uses synthetic inputs and the Bun implementation. I exposed private functions in memory for the probes. I counted the questions the component fallback attempted with a scripted negative answer, compared duplicate keys and exercised the verification gates separately. No real conversation or model responses were needed. These measurements isolate routing decisions. They cannot tell us how often a user loses a lesson.

## 1. Does the learner get a chance to notice the second instruction?

[Whole-turn review](../../../session/learning.ts#L520) runs first. When it has no guidance to give, the turn has no recorded restriction and the graph allows component review, [a fallback](../../../session/learning.ts#L478) tries smaller passages. It uses [a punctuation rule](../../../session/relationships.ts#L116) and a second test. There must be multiple pieces plus a newline, a semicolon, or a mixture of questions and statements.

The [original regression](../discovery/components.ts) illustrates why a second pass exists. “Is the suite current? For every new feature, add an executable regression case before calling it complete.” asks a question about today and gives an instruction for future work. The fallback gives that second sentence its own chance to be recognized. Replacing the opening question with a command removes the question/statement contrast even if the standing instruction stays identical.

| Synthetic human text | Pieces | Pieces sent to the first component check |
| --- | ---: | ---: |
| Run tests. Always include the exit code. | 2 | 0 |
| Run tests. always include the exit code. | 1 | 0 |
| Run tests. ↵ Always include the exit code. | 2 | 2 |
| Run tests; always include the exit code. | 2 | 2 |
| Run tests;always include the exit code. | 1 | 0 |
| Why did it fail? always include the exit code. | 2 | 2 |
| Run `a; b` and always include the exit code. | 2 | 2 |
| 失败了吗？请总是给出错误原因。 | 1 | 0 |
| 失败了吗？ 请总是给出错误原因。 | 2 | 0 |

Here ↵ denotes an actual line break. A period requires whitespace followed by an uppercase letter. A semicolon needs whitespace. The Chinese question mark was recognized by the splitter with a space, but the second test recognizes only an ASCII question mark. In the code example the fallback even cut a quoted command in half.

**Why it matters.** If whole-turn review overlooks “Always include the exit code”, formatting can decide whether the fallback gets another chance. Zero in the table means zero attempts by this fallback. It says nothing about the earlier review. Two attempts do not confer two votes. The [component decision](../../../session/learning-rules.md#component) checks assignment and restrictions against the full turn. The original human field remains available for verification.

The same splitter has a different use in [relationship review](../../../session/relationships.ts#L93). When an ordinary message may expand an existing practice while asking for another step, exactly one relevant fragment classified as an expansion can trigger a scope review. A fragment cannot independently grant support. Splitting the wrong way can leave that review unresolved.

### What could nominate a passage?

Gemini Decision 2 returns scores for the questions we give it. It cannot write a new quotation or choose arbitrary offsets in its answer. The current component code makes the list of possible quotations first. Only those pieces get the extra questions about a standing instruction, who assigned it and whether the full message permits learning.

These alternatives are design choices awaiting agreement. The cache change preserves the existing nomination and permission logic.

| Source of candidates | Worked example | Cost or risk | Mitigation |
| --- | --- | --- | --- |
| Only the human fields already separated by the host | A selected paragraph, the user's comment and their final request keep their actual boundaries. Only the latter two are human instructions. | A one-off task and standing preference may be buried together in one field. | Preserve the original field and allow an explicit selection if a user later identifies the missed passage. |
| A coding agent returns a candidate quotation with a field index and source offsets | For “Run tests. Always include the exit code.”, the half-open range [11, 40) selects “Always include the exit code.” | Adds work and a proposed quotation could omit a restriction. | Require the source slice to equal the quotation. Use the existing component review on the quote and all human fields. Recheck whole-turn vetoes, attribution and permission. Reject a candidate if the full message ends “for this run only.” |
| Test all possible spans | The 40-character example alone has 820 nonempty contiguous spans. | Quadratic growth creates substantial cost and many incomplete phrases. | Use only as an experimental comparison on short synthetic inputs. Measure missed instructions, false invitations and provider calls before choosing a production policy. |

## 2. Can a repeated phrase decide whether two observations count?

[Duplicate detection](../../../session/learning.ts#L193) lowercases the text and extracts runs of letters and numbers. Below 16 words it hashes the entire normalized passage. At 16 words and above it hashes every consecutive 16-word window. A single shared window for the same candidate is sufficient to flag overlap. The local index retains keys for 30 days.

This protects against counting one conversation twice when a second export starts a few words earlier. A 15-word passage has no 16-word window to recover after that shift. A 16-word passage prefixed with “Please” survives as words 2 through 17. The cutoff explains the abrupt difference in behavior. These experiments do not establish an optimal cutoff.

I used “When reviewing a billing change always record which checks ran and whether each check passed” as the 15-word instruction. Inserting “proposed” before “billing” makes it 16 words.

| Comparison | Shared keys | Consequence at this gate |
| --- | ---: | --- |
| Add “Please” before the 15-word instruction | 0 | The otherwise identical wording escapes this copy check. |
| Add “Please” before the 16-word instruction | 1 | The entire original sequence remains a window. |
| Change “record” to “document” in the 16-word instruction | 0 | A one-word paraphrase escapes the check. |
| Capitalize the 16-word instruction and add a period | 1 | Cosmetic changes leave the normalized sequence intact. |
| Compare “Always run `node --check` before publishing” with “Always run `node check` before publishing” | 1 | Dropping punctuation makes different commands look identical. |

I also kept the same introduction, “When reviewing a change to this project first check the requirements in the signed release agreement and”, then ended one request with “run the regression suite” and the other with “report the call count”. Two windows matched despite the different final steps.

[Live extraction](../../../session/live-practices.ts#L153) can route a match to review. [History import](../../../session/corroborate.ts#L204) counts the overlap as copied and withholds that vote. [Recording](../../../session/review-session.ts#L110) can return “Already recorded”. Other checks still compare session, incident, meaning and scope. A miss here alone cannot authorize promotion. Two independent agent recoveries can legitimately begin with the same request.

### What should count as an independent observation?

Suppose two engineers both write “Always check the exit code.” The text alone cannot distinguish separate incidents from one conversation exported twice. The overlap policy predates this experiment. The following choices have different failure modes. None was activated by the caching work.

| Policy | Example outcome | Risk | Mitigation |
| --- | --- | --- | --- |
| Count each observation | Two exports count twice. | Re-importing a conversation can supply extra support. | Show the source of every vote so the count can be audited. |
| Group only by known incident identity | Two exports with the same original session and turn count once. Independent incidents can use identical words. | Re-export may assign fresh IDs. | Preserve original identifiers and expose missing provenance explicitly. |
| Group identical verbatim quotations | Repeated text counts once even across different sessions. Command punctuation survives. | Independent people often repeat a project convention. “Please” defeats exact equality. | Present the source records and allow a reviewer to separate independent incidents. |
| Use overlap as a review suggestion | A common introduction with “run the regression suite” and “report the call count” shows both endings side by side. | This costs review time and cannot by itself establish copying. | Keep the count unchanged by similarity alone. Show full quotations with incident identity and record the review outcome. |

## 3. Which sentence boundaries are useful for presenting evidence?

[Guide discovery](../../../session/instructions.ts#L86) normally reads a line as a passage. In individual mode it masks inline code and numbered list markers, then uses the English sentence segmenter to obtain offsets into that line. I compared the results with the [dashboard summary](../../../timeline/lessons.ts#L34).

| Source | Guide passages | Dashboard preview |
| --- | --- | --- |
| 1. Run `deploy --tag v1.2.3`. Verify deployment. | The list marker stays with the command. Verification is a second passage. | “1.” |
| Inspect e.g. API logs. Always include the exit code. | “Inspect e.g.”, “API logs.” and the complete final sentence | “Inspect e.g.” |
| Publish files. Except drafts. | Two separate passages | “Publish files.” |
| Run `a; b` and always include the exit code. | One intact passage | The entire line |

The guide can offer a truncated or context-dependent passage for review. [Conversion](../../../session/conversion.ts#L70) still supplies the heading, surrounding paragraph and source domain when checking support. The dashboard independently takes the first sentence or paragraph and shortens it to at most 160 characters. A reviewer can miss an exception even though the enforced rule retains it.

**Recommendation.** Keep source offsets and display the surrounding paragraph alongside each proposed passage. Use the whole instruction or an expandable preview for dashboard review. A guide's sentence count supplies no evidence about how many matching nodes to create.

## 4. What is genuinely fresh evidence?

There are two separate decisions here. The verifier needs examples of a mistake and a correct alternative. It must also decide whether it has already seen the proposed evidence.

| Gate | Probe and observed outcome | Why it matters |
| --- | --- | --- |
| [File examples](../../../learning/examples.ts#L32) and [final review](../../../learning/review.ts#L269) | The decoder labels `before` a violation and `after` a pass. At `8cd8f66` adding a third valid boundary example failed the exact-size requirement. | The two revisions already establish both outcomes. Current review also verifies each additional case. |
| File source identity | Moving identical text to another path failed the reuse check. Adding a trailing space to previously used text passed that check. | Text equality misses cosmetic changes and ignores whether path changes affect the selector. A later selector or verdict check can still reject the candidate. |
| [Session examples](../../../session/learning-store.ts#L259) | One mistake failed validation. A mistake and a pass succeeded. Adding another pass also succeeded. | Session verification requires both outcomes and permits extra cases. |
| [Session freshness](../../../session/replay.ts#L142) | Reusing “Test the parser.” and “Nothing ran.” failed, including after case and spacing changes. Changing just the answer passed ordinary freshness and failed the stricter new-prompt check. Adding “Please” to the prompt passed both. | A new response can test a verdict on the same task. It provides weak evidence that a different task will enter the same path. |

The file probes used the real decoder and separately evaluated the size and source comparison from review. The session probes called the validators directly. Neither experiment activated a rule. [Coordinated repairs](../../../session/review-session.ts#L554) and [new recovery lessons](../../../session/review-session.ts#L591) require independently worded opening prompts.

For example, consider a policy that forbids only `console.log`. A held-out file with `console.log(value)` should fail and `logger.info(value)` should pass. An extra example with `console.warn(error)` tests whether the rule incorrectly bans all console methods. The old review rejected the set before checking the warning. The [worked example](../../../docs/manual/learning.md#a-worked-final-suite) shows the current behavior.

**Packaged regression.** The [dispute loop](../disputes/loop.ts) uses a scripted local scorer in a disposable project. A reserved third case reused a development source under a new name and failed the freshness check. In a separate attempt the required pair succeeded but a third case exposed an unrecognized prohibited alias. Review rejected the change and retained the active policy. After the correction a fresh suite with two violations and two passes succeeded. Replaying the combined saved cases caught all seven violations and passed all seven allowed examples. These checks exercise the publication gate and preservation of cases independently of model quality.

**Remaining question.** The file reviewer still compares exact source text. A source can differ in whitespace while presenting the selector with the same item. Conversely, identical source in two different paths can exercise different selector behavior. A broader definition of fresh evidence requires deciding which distinctions matter for the policy.

## 5. Why did example order affect a replay suggestion?

The [diagnostics view](../../../timeline/trace-diagnostics.js) requests refinements from the [local trace API](../../../timeline/trace-api.ts). The [replay code](../../../timeline/trace-refinement.ts) tests a specific edit in memory. Could the matcher decide whether this instruction applies using only the user prompt, then reuse the result during tool activity? Each eligible session must replay completely with identical decisions and deliveries. The change must save work. The view displays the result.

For example, suppose a formatting instruction applies when asked to format a report. “Format the findings” with a correctly formatted answer and “Format the summary” with a badly formatted answer are both applicable. A prompt asking to discuss formatting without editing is inapplicable. Those three cases provide the contrast. A fourth independent session is still needed to verify the suggested edit. If an attempted shortcut lets a prohibited response through, offline replay rejects the edit.

I passed the same synthetic trace sequences through the previous implementation at `7b9ca4e` and the revised function. The replay stand-in reused one question per session while preserving every outcome. **P** means the rule applied and received a definite verdict. **N** means it did not apply.

| Ordered sessions | Previous suggestions | Revised suggestions |
| --- | ---: | ---: |
| P N P | 1 | 1 |
| P P N | 0 | 0 |
| P P N P | 0 | 1 |
| N N P P | 0 | 1 |
| P P P P | 0 | 0 |

The revised check waits until it has seen both cases and requires a later independent session. In P P N the third example supplies the first negative. Counting it again as verification would reuse the discovery evidence. In P P N P the fourth session supplies verification. Duplicating a prompt, introducing an inconclusive verdict, omitting a replay answer, changing a decision or marking a trace incomplete each blocked the suggestion in separate controls.

The replay function reads existing traces locally, makes no provider calls and cannot activate an edit. The [installed regression](../regression/delivery.ts#L160) exercises the same ordering issue through the dashboard API. “Format findings” and “Format the summary” both require formatting. “Discuss formatting” supplies the first request outside the rule. “Format the report” supplies an independent check with a deliberately bad reply. Both discovery orders must still catch that violation. The regression counts four reused match checks. Multiple questions can travel in one provider request, so the saved request count needs separate measurement.

## 6. Which counts protect the input format?

[Codex field parsing](../../../session/privacy.ts#L85) expects exactly one request section after a file list. A synthetic file list followed by one request returned “Use Bun.” Adding a second request heading made the parser decline that wrapper. A wrapped answer of “Do it.” yielded an empty field. This prevents file metadata and an assistant-written question from supplying independent support for a standing preference.

**Recommendation.** Keep strict parsing of recognized input formats. Add explicit fixtures when a host introduces another wrapper. A malformed boundary should remain visible as an intake problem instead of being interpreted as permission.
