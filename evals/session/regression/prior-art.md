# How we check changes to session learning

A higher total can conceal a broken instruction. For example, the [historical comparison](README.md) gained five required topics overall and lost two that previously worked. We keep each observed loss visible and fail the candidate independently of the total. This is a repository decision. The sources below informed the method.

| Prior art | How we use it |
| --- | --- |
| [Anthropic on evaluating agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) | Check both the transcript and resulting state. Treat a first denial and a verified repair as separate outcomes. Keep release checks separate from exploration. |
| [OpenAI on evaluating skills](https://developers.openai.com/blog/eval-skills) | Give the agent realistic tasks. Check whether guidance arrived, whether it should have stayed silent and what the agent actually did. Prefer executable checks where the expected outcome is observable. |
| [Google on agent evaluation](https://developers.googleblog.com/en/evaluating-ai-agents-moving-past-the-vibe-check/) | Start with a complete user journey. Checkpoints expose where a decision went wrong. Automate the repeatable part in [CI](../../../.github/workflows/session-regression.yml). |
| [CheckList](https://arxiv.org/abs/2005.04118) | Pair small behavioral changes with explicit expected outcomes. Change the final sentence of a long report, or keep a comment fixed while changing its selection. |
| [τ-bench](https://arxiv.org/abs/2406.12045) | Verify resulting state against labels. Repeated independent agent runs are required to estimate reliability. Rerunning a recorded answer only checks reproducibility. |
| [AgentEvals](https://github.com/langchain-ai/agentevals) | Specify which steps and ordering matter. Corrections must refer to the original violation. Unrelated tool choices do not earn or erase credit. |
| [xAI's evaluation framework](https://data.x.ai/2025-12-31-xai-frontier-artificial-intelligence-framework.pdf#page=7) | Declare the acceptance rule before measuring. The framework addresses different risks, so we set our own criteria for this project. |

The [executable comparison](journeys.ts) checks structural reachability, host behavior and linked corrections. The [local rules](../authoring-tree/evaluation/README.md) ask the coding agent to make fair comparisons and bound its claims. A language model may miss misleading prose, so a favorable judgment never overrides a failed checkpoint.

For each new change, freeze the previous observations and expected outcomes, compare the same conversations and inspect the individual differences. Include negative controls. Reserve independently authored task families for a single evaluation after tuning. Once examined, those cases join the development set. Record which prompts share a family, how many distinct trials ran, and whether the evidence came from a replay, a live decision model, or a real coding agent. A fixed replay cannot measure a changed agent response to new guidance.
