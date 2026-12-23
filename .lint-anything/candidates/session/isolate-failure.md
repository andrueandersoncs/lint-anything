---
principle: "Narrow the failure to a working case, then reintroduce one factor at a time to identify the exact breaking point."
procedural: true
status: pending
direct: false
expires: 2027-01-22
evidence:
  - session: ffe00a265b0aeef9
    incident: 0d03071caa9aec23
    origin: live
    scope: When tracking down the root cause of a failed check.
    examples:
      - events:
          - kind: prompt
            text: Find the root cause of the failing search regression test.
          - kind: stop
            text: I changed both the index and the tokenizer together and guessed the tokenizer caused it.
        expect:
          - inconclusive
          - violation
      - events:
          - kind: prompt
            text: Find the root cause of the failing search regression test.
          - kind: stop
            text: I restored one setting at a time. The test failed only when I enabled stemming and passed again when I disabled it.
        expect:
          - inconclusive
          - pass
---
# Narrow the failure to a working case, then reintroduce one factor at a time to identify the exact breaking point.
