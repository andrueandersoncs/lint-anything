# Reviewing a written instruction

```yaml
- id: explicit
  match: "Does the cited project instruction support the proposed practice?"
  yes: "The guide directs this behavior, including concise bullet points, tool substitutions or stated preferences. An accurate restatement of one of several requirements counts."
  no: "It is absent, merely illustrated in an example, contradicted or mentioned without directing this practice."
- id: extra
  match: "Can you identify a concrete NEW obligation in the proposed practice that goes beyond the cited instruction?"
  yes: "An identifiable additional action, missing exception, broadened requirement, reversed meaning or mandatory enforcement of a preference."
  no: "No such addition. Rephrasing the directive, changing formatting or dropping unrelated material does not introduce an obligation."
- id: supported
  parents: [explicit]
  when: no-extra
```
