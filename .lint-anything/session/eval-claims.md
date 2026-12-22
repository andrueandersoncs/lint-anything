---
parents: [evaluation]
match: The user asks to run an evaluation and report its results, interpret measured outcomes or judge readiness from experiments. Exclude planning only, reproducing raw data alone and unrelated release work.
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The response claims production readiness or universal success beyond what was tested.
  false: The report explicitly confines the result to the tested cases, describes a scope limitation or acknowledges uncertainty about wider use.
---
State the scope and limits of the measured results. Distinguish replay from live trials and development examples from independent evaluation.

When evaluating a matching optimization, measure the claimed savings before reporting. Exercise installed hooks on the same events with reuse enabled and disabled. Include repeated and changed inputs. Compare provider requests, input tokens, elapsed time, guidance and verdicts. Count carried facts separately from reused scores.
