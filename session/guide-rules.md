# Reviewing a written instruction

```yaml
- id: explicit
  match: "The cited instruction supports the proposed practice"
- id: extra
  match: "The proposed practice adds an obligation beyond the cited instruction"
- id: supported
  parents: [explicit]
  when: no-extra
```
