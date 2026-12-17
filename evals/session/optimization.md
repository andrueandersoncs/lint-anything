# Comparing applicability and violation decisions

AC 3.4 uses twelve synthetic verification reports from six families. All are separate from the PR development cases in the [learning replay](learning.md). We compare the same ordered evidence at completion across four versions of a rule. One edit changes only the applicability condition. The other changes only the violation and compliance criteria. Every version shares the same parent, instruction, 0.8 positive cutoff and 0.2 negative cutoff.

**The default answers are simulated.** The [fixture](optimization.ts) explicitly specifies five responses per case, including mistakes, a missed ancestor and a regression. We exercise the real matcher, verdict logic and scoring. The [observations](optimization.json) show how to reproduce the metrics. They do not measure real model accuracy or demonstrate that a wording change helps.

| Version | Match precision / recall | Violation precision / recall with applicability supplied | End-to-end violation precision / recall | False interventions | Missed by ancestor |
|---|---|---|---|---:|---:|
| Initial | 7/9 · 7/10 | 1/3 · 1/4 | 0/4 · 0/4 | 4 | 1 |
| Match edit only | 8/8 · 8/10 | 1/3 · 1/4 | 1/3 · 1/4 | 2 | 1 |
| Criteria edit only | 7/9 · 7/10 | 4/4 · 4/4 | 2/2 · 2/4 | 0 | 1 |
| Both edits | 8/8 · 8/10 | 4/4 · 4/4 | 3/3 · 3/4 | 0 | 1 |

A false intervention is an unexpected violation at a simulated first Stop. A missed ancestor is an applicable case the same leaf recognizes when evaluated alone. The theme example reaches that leaf only without routing. The changed match loses a previously recognized build example. Missing check results remain inconclusive. The [review gate](learning.ts) also exercises rejection and preservation of a failed final case.

The comparison uses 2,000 seeded paired resamples of whole families. The simulated 95% interval for the change in match recall spans −20 to +44.4 percentage points. For end-to-end violation recall after the criteria edit it spans 0 to +100 points. Both include zero. No version is selected for production. A live claim would require independently reviewed fresh holdouts, predeclared bounds on recall, false interventions, latency and cost, and measurements of all four.

Run `bun evals/session/optimization.ts` for the offline comparison. To evaluate the same public synthetic fixtures against a configured endpoint, run `bun evals/session/optimization.ts live` and keep the JSON separate. The latter makes billed requests where applicable. It gives an exploratory comparison on visible fixtures, without an unseen live holdout.
