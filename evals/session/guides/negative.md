# Reviewing a written instruction

```yaml
- id: explicit
  match: "Does the cited project instruction support the proposed practice?"
  yes: "The guide directs this behavior, including concise bullet points, tool substitutions or stated preferences. An accurate restatement of one of several requirements counts."
  no: "It is absent, merely illustrated in an example, contradicted or mentioned without directing this practice."
- id: extra
  match: "Does the proposal impose a stronger or different requirement than the cited text?"
  yes: "A new obligation, lost exception, broader scope, reversed direction, or preference made mandatory."
  no: "Equivalent wording or isolating a single practice while preserving its scope and strength."
- id: supported
  parents: [explicit]
  when: no-extra
```
