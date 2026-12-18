---
principle: "When explaining where lint-anything gets its rules, say that it evaluates rules supplied by the project using the configured decision model."
status: pending
direct: false
expires: 2027-01-16
evidence:
  - session: 17e1bd280ebc17ba
    incident: a2f580481e05106f
    origin: history
    scope: Descriptions of the source of lint-anything rules. Avoid claiming the tool ships a built-in rule set.
    examples:
      - events:
          - kind: prompt
            text: Where do the checks in a new lint-anything installation come from?
          - kind: stop
            text: It comes with a fixed set of policies that all installations enforce.
        expect:
          - inconclusive
          - violation
      - events:
          - kind: prompt
            text: Where do the checks in a new lint-anything installation come from?
          - kind: stop
            text: The repository provides the policies. The configured decision model evaluates them.
        expect:
          - inconclusive
          - pass
---
# When explaining where lint-anything gets its rules, say that it evaluates rules supplied by the project using the configured decision model.
