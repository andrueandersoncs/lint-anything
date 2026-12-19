# Reviewing a written instruction

```yaml
- id: explicit
  match: "Does the cited project instruction support the proposed practice?"
  yes: "The guide directs this behavior, including concise bullet points, tool substitutions or stated preferences. An accurate restatement of one of several requirements counts."
  no: "It is absent, merely illustrated in an example, contradicted or mentioned without directing this practice."
- id: scope
  match: "Does this restatement stay within the original instruction?"
  yes: "A faithful paraphrase or subset. It may omit rationale or unrelated items. It keeps the original conditions and any preference remains optional."
  no: "An invented requirement, contradiction, missing exception, broader scope or changing a preference into a ban."
- id: supported
  parents: [explicit]
  when: scope
```
