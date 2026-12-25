# Designing the project impact dashboard

Someone arriving from a shared screen should be able to answer three questions. What has lint-anything done for this project? How did it help? What could I tell my coding agent next time?

## Inspect a real project

From a project with the package installed, run `bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts`. Open the full address it prints and keep it private. Each checkout has its own activity and fix counts. **View example** opens fictional data. See [Project impact](../README.md#project-impact) for counting and storage details.

To check why a particular instruction appeared, open **Decision traces → Advanced → Capture settings**, enable **Capture future events** and save. Capture is optional. It can retain prompts, code and replies that include sensitive text. Reproduce the task, refresh the page and select the relevant decision under **Conversations**.

| Question | What to inspect |
| --- | --- |
| Did this condition match? | Follow the graph from the matched parent to the child. A skipped child can inherit uncertainty without the model seeing a question about it. |
| What did the model receive? | Open **Model requests** when present. Compare the input, questions and scores. One request can contain several questions. |
| Did the hook send guidance? | Inspect **Hook response**. The instruction shown in a rule definition is what the rule calls for. The returned response shows what was sent. |
| Did it help? | Look for a linked intervention and a verified correction. A correct first attempt alone tells you nothing about what the agent would have done without the reminder. |

**Diagnostics** shows captured usage, cache reuse and timing. **Experiments** can compare a different graph using the same recorded agent actions. Replaying a conversation leaves the project rules untouched. A live comparison requires confirmation before it sends data to the configured model. [Decision traces and replay](../README.md#decision-traces)

## A first visit

This walkthrough simulates a first visit to the [dashboard and example project](../README.md#project-impact). Try reading only the visible screen at each step.

| What the visitor sees | What they might ask | What the interface should show |
| --- | --- | --- |
| An empty dashboard | “Do I need to learn a rule language?” | A correction the visitor could give an agent in their own words, and a way to try an example. |
| Two checks passed | “Was someone testing me? What passed?” | Identify the coding agent and show the project instructions its actions or replies were checked against. A first pass alone can’t establish whether a reminder helped. |
| Many cases with no clear result | “Did all those checks run?” | Separate missing evidence from a skipped or inconclusive check. A rule can change before the agent finishes, leaving a case under each version. |
| “Open pull requests ready for review.” | “Am I supposed to open a pull request now?” | Introduce the quote as an instruction for the agent. Keep that label on a phone. Expanding it shows when it applies. |
| Four requests for a correction and two verified results | “Did the other two fail?” | Distinguish missing confirmation from a known failure. Show a concrete example of what the agent tried, how lint-anything responded and what the agent did next. |
| A rule about pricing | “Why does this project care where pricing lives?” | Show the feedback that taught the rule. Compare a route that chose its own shipping fee with the corrected route that asked the pricing service. |
| The result of that fix | “How can I get the same benefit?” | Make the connection back to feedback. The visitor can tell their agent where a decision belongs and later check whether the rule caught the same mistake elsewhere. |
| Find rules for your project | “Will clicking this send my conversations somewhere?” | Group the three sources together. Say exactly what gets copied, where to paste it and how to choose one skill or all project skills. |

## Review rules

1. **Start with a question a person would ask.** After five seconds with the overview, can a new visitor name a concrete outcome and the period it covers?
2. **Make each result understandable in place.** Name the actor, the work being checked and the result. Read every instruction as if the reader might think it was directed at them.
3. **Let the layout teach the product.** Keep learning, agent corrections and code fixes in the same order across the example, empty projects and active projects. Explain what would appear in an empty section. Show only the steps supported by the saved evidence.
4. **Give each view a purpose.** Lead with outcomes. Let people compare rules, then open evidence. Keep counting definitions in How we count and identifiers, exact times and diagnostics in technical details. This applies the [Diátaxis distinction between reference and explanation](https://diataxis.fr/reference-explanation/).
5. **Give every number a unit and scope.** Name the denominator in words. Label chart periods independently of lifetime totals. Make it obvious when filtering changes the rows while totals still cover the whole period.
6. **Make uncertainty visible.** Distinguish no activity, no applicable rule, a pending check, an inconclusive result, missing evidence and a failed check. Preserve the difference between sending a reminder and confirming delivery. Label current wording when outcomes came from other versions.
7. **Use actions people can predict.** A button that copies a prompt should say so. An action promising a verified correction should open one. Never require hovering for essential context.
8. **Use space according to content.** Give tables and comparisons the available width. Keep prose short enough to scan. Recheck the smallest layout for lost headings, ambiguous quotes and clipped controls.

For the next change, try the empty state, a project with just a few first passes, and the populated example. Open one correction, follow one learned rule to a code change, and try the same tasks on a phone. Ask what someone could conclude incorrectly at each step.
