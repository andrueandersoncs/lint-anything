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

**Recommendation.** Have the existing learner nominate exact spans from the original human field when its ordinary review leaves a possible practice unresolved. Preserve whole-turn vetoes, original attribution and a single receipt. Test identical instructions across punctuation, capitalization, languages, code quotes and later withdrawals. Measure missed instructions, mistaken invitations and extra provider requests before replacing the fallback. Adding another punctuation exception would leave the same dependency on writing style.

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

**Recommendation.** Keep identity checks for the same source and incident. Treat partial textual overlap as a reason to compare the specific supporting spans and their origin. Preserve command punctuation. Withhold ambiguous votes pending review. Test shifted exports, shared boilerplate, paraphrases and commands differing by a flag before changing the threshold. A different number alone cannot resolve these examples.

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
| [File examples](../../../learning/examples.ts#L32) and [final review](../../../learning/review.ts#L269) | The decoder labels `before` a violation and `after` a pass. A fresh pair passed the size and identity test. Adding a third valid boundary example failed the exact-size requirement. | The two revisions establish both sides of the check. The exact-size restriction additionally excludes useful independent cases. |
| File source identity | Moving identical text to another path failed the reuse check. Adding a trailing space to previously used text passed that check. | Text equality misses cosmetic changes and ignores whether path changes affect the selector. A later selector or verdict check can still reject the candidate. |
| [Session examples](../../../session/learning-store.ts#L259) | One mistake failed validation. A mistake and a pass succeeded. Adding another pass also succeeded. | Session verification requires both outcomes and permits extra cases. |
| [Session freshness](../../../session/replay.ts#L142) | Reusing “Test the parser.” and “Nothing ran.” failed, including after case and spacing changes. Changing just the answer passed ordinary freshness and failed the stricter new-prompt check. Adding “Please” to the prompt passed both. | A new response can test a verdict on the same task. It provides weak evidence that a different task will enter the same path. |

The file probes used the real decoder and separately evaluated the size and source comparison from review. The session probes called the validators directly. Neither experiment activated a rule. [Coordinated repairs](../../../session/review-session.ts#L554) and [new recovery lessons](../../../session/review-session.ts#L591) require independently worded opening prompts.

For example, consider a policy that forbids only `console.log`. A held-out file with `console.log(value)` should fail and `logger.info(value)` should pass. An extra example with `console.warn(error)` tests whether the rule incorrectly bans all console methods. Even if all three snippets are new, the decoder produces three cases and the review requires exactly two. It rejects the set before checking the warning. Independent evidence and exact pair size are separate requirements in the current code.

**Recommendation.** Require contrasting outcomes, allow extra independently reserved file examples and check every one. Record the observable selector input and the relevant task distinction when checking freshness. Keep exact source text because case and spaces can carry meaning in code. Use a second review for superficial variants before counting them as transfer evidence.

## 5. Why did example order affect dashboard suggestions?

The [dashboard](../../../timeline/trace-refinement.ts#L41) checks whether a rule could reuse a prompt decision on later events. Previously, the first two sessions had to supply both sides. If the first two requests needed the rule, the third session was never considered, even when it supplied the missing contrast.

I passed the same synthetic trace sequences through the previous implementation at `7b9ca4e` and the revised function. The replay stand-in reused one question per session while preserving every outcome. **P** means the rule applied and received a definite verdict. **N** means it did not apply.

| Ordered sessions | Previous suggestions | Revised suggestions |
| --- | ---: | ---: |
| P N P | 1 | 1 |
| P P N | 0 | 0 |
| P P N P | 0 | 1 |
| N N P P | 0 | 1 |
| P P P P | 0 | 0 |

The revised check waits until it has seen both cases and requires a later independent session. In P P N the third example supplies the first negative. Counting it again as verification would reuse the discovery evidence. In P P N P the fourth session supplies verification. Duplicating a prompt, introducing an inconclusive verdict, omitting a replay answer, changing a decision or marking a trace incomplete each blocked the suggestion in separate controls.

This change produces a review suggestion only. It reads existing traces locally and cannot activate an edit. The [installed regression](../regression/delivery.ts#L160) exercises the same ordering issue through the dashboard API. “Format findings” and “Format the summary” both require formatting. “Discuss formatting” supplies the first request outside the rule. “Format the report” supplies an independent check with a deliberately bad reply. Both discovery orders must still catch that violation. The regression counts four reused match checks. Multiple questions can travel in one provider request, so the saved request count needs separate measurement.

## 6. Which counts protect the input format?

[Codex field parsing](../../../session/privacy.ts#L85) expects exactly one request section after a file list. A synthetic file list followed by one request returned “Use Bun.” Adding a second request heading made the parser decline that wrapper. A wrapped answer of “Do it.” yielded an empty field. This prevents file metadata and an assistant-written question from supplying independent support for a standing preference.

**Recommendation.** Keep strict parsing of recognized input formats. Add explicit fixtures when a host introduces another wrapper. A malformed boundary should remain visible as an intake problem instead of being interpreted as permission.
