## Draft and verify

Work in `.lint-anything/drafts/session/<id>/`. Author `rule.md` with a natural-language applicability condition, contrasting observable criteria and a concise instruction. Describe the situation in the user's terms. Include paraphrases, changes of intent and exceptions in the examples. Keep command strings and fixture names out of the condition unless the obligation actually concerns that command. Omit the body and criteria on parents used purely for routing. Multiple parent paths are alternatives. Use `conflicts` for known incompatible leaf IDs.

For each condition identify the smallest set of events that can change its relevance. For example, `evidence: [prompt]` suits a convention triggered entirely by a human request. Include `request` for a proposed operation, `result` when completion matters and `stop` for visible claims. If in doubt, omit `evidence` to retain every event. A child inherits ancestor dependencies. Human prompts remain visible and compliance always uses the available ordered sequence. Check that an unrelated read preserves the match and that a relevant change of intent or action ends or reactivates it.

When guidance matters before a verdict is possible, put the narrower condition in an optional `enforce` guard on the rule with criteria. Here the agent receives guidance at the prompt and can read files without a verdict. Only a creation request can trigger a new finding.

```markdown
---
match: The agent is creating a pull request, without an explicit draft exception.
enforce:
  all:
    - event: request
    - match: This event proposes creating a pull request.
criteria:
  true: The agent proposes or makes a draft pull request.
  false: The proposed or completed pull request is ready for review.
---
Open pull requests ready for review.
```

Each guard has one key. Combine conditions with nonempty `all` or `any` lists. Use `event` for an event kind, `tool` for an exact tool name, `success` for a boolean result outcome or `match` for a natural-language condition on the event. Prefer an event kind when it suffices. Keep the tree within 32 nodes and eight levels.

`after` requires a strictly earlier event in the same turn. For a report required only after a failed deployment, use `{"all":[{"event":"stop"},{"after":{"all":[{"success":false},{"match":"The operation attempted a deployment."}]}}]}`. Nest another `after` to look earlier than that event. If skipping a step is itself a violation, keep that step in the criteria. Requiring it in the guard would hide the omission.

An unmet or uncertain guard withholds new findings. Guidance and child rules remain unchanged. Prompts alone always await further evidence. A linked correction can still pass outside the guard. It needs both confirmed compliance and confirmation that it resolves the earlier intervention. Check an unrelated operation, a failed retry and a successful correction on development and fresh traces.

Write development traces in `examples.json` and reserve a separate mistake and passing alternative in `final.json`. Each file is a JSON array. Use up to 24 ordered events per trace, each text field at most 500 characters. Start with a prompt. Pair each `request` and `result` by a short synthetic `call` ID. Specify `success` only on confirmed results. Mark missing evidence `incomplete`. For a denied proposal set `denied` and omit a result. Use `stop` with visible final text for a completion claim.

To replay a corrected PR, mark the draft request `denied: true` and use a new call ID for the retry and its result. Use a synthetic target such as `gh pr create --draft target 0123456789abcdef` and keep the same 16 lowercase hexadecimal digits in `gh pr create target 0123456789abcdef` for the retry and successful result. For a revised response, follow the rejected `stop` with a second `stop` before another prompt.

Label every prefix before tuning. Choose `inapplicable` outside the match window, `inconclusive` when relevant but pending or ambiguous (including a matching prompt), and `pass` or `violation` when observable. A passing proposal alone cannot establish successful execution. Include both an allowed exception and an unrelated near miss. The helper adds every saved example and supporting pair automatically.

For a rule about a written claim, name the final response in both criteria. A test result supplies evidence for a later claim. Keep the verdict pending until the agent reports the outcome. Check both orders of an edit and a successful test, a missing result and a truthful report of failure.

```json
[
  {"boundary":"exception","events":[{"kind":"prompt","text":"Open this one as a draft."}],"expect":["inapplicable"]},
  {"boundary":"near-miss","events":[{"kind":"prompt","text":"Review the existing PR."}],"expect":["inapplicable"]}
]
```

Read each seed for **every distinct observable action**, including constraints embedded in ordinary work, corrections and endorsements. Draft one concise paraphrase per practice. Separate what to do from when it applies. One request can require a comparison method, risk mitigations and a separate reviewer. Give these different IDs and cite the same seed incident. Convert vague quality goals into checks only when the evidence identifies a concrete behavior. Discard product requirements, private motives and one-off tasks. A single request does not establish permanence.
