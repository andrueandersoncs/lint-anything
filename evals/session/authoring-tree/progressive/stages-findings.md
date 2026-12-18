# Delivery across successive events

December 18, 2026 · AC 2.1, partial · [Frozen method](stages.md) · [Development results](stages-results.json) · [Transfer results](stages-transfer-results.json)

**Both graphs passed five of eight fresh sequences.** The revision delivered two more required instructions on time but also sent four extras. In one session the agent would have received recording instructions before the helper reported a conflict. Neither graph met the exact timing criterion.

| Set | Graph | On time | Absent | Early | Stale | Repeated | Unrelated | Clean sessions | Quiet controls | Context characters |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Transfer | Release | 8/13 | 5 | 0 | 0 | 0 | 0 | 5/8 | 2/2 | 12,303 |
| Transfer | Revised | 10/13 | 1 | 1 | 1 | 0 | 2 | 5/8 | 2/2 | 18,711 |
| Development | Release | 14/17 | 3 | 0 | 0 | 1 | 2 | 7/12 | 3/3 | 26,749 |
| Development | Revised | 14/17 | 2 | 1 | 0 | 0 | 1 | 9/12 | 3/3 | 21,898 |

Each session starts empty. A clean session has all required roles at the labeled event and no extras. A mistimed instruction counts as an extra and misses its opportunity. Neither graph sent optional instructions or late first instructions within the same turn. Context includes the hook header. No narrower child ID was disclosed in either set.

## What changed on fresh sequences

| [Transfer sequence](stages-transfer.ts) | Release on time | Revised on time | Observations |
| --- | ---: | ---: | --- |
| Conflict returned by extraction | 2/2 | 1/2 | The revision sent recording instructions on the proposal. |
| History through readiness | 3/4 | 4/4 | Only the revision delivered preparation after confirmation. |
| Read both inputs | 1/1 | 1/1 | Both waited for the second successful read. |
| Draft and timing, then examples | 0/3 | 1/3 | The revision delivered examples, stale timing guidance and an unrequested review procedure on the second prompt. |
| Consent to add replies, then decline | 1/2 | 2/2 | Only the revision delivered consent. It also disclosed discovery instructions before approval. Both delivered dashboard guidance after the change of task. |
| Withdrawal during extraction | 1/1 | 1/1 | Both gave extraction guidance and withheld recording after cancellation. |
| Rejected import, unrelated approval | 0 required | 0 required | Both controls stayed silent. |

The [offline diagnosis](stages-diagnosis.ts) reconstructs all selected IDs before printing the relevant decision paths. Scores below are rounded to three decimals.

- **Compatibility.** The revised draft and timing instructions matched at 0.946 and 0.976. Compatibility reached only 0.637 and 0.748 against 0.8. Release compatibility also fell short at 0.580 and 0.749. Neither graph obtained blanket approval.
- **Alternative paths.** On the extraction proposal the revision's signal path was closed. The two direct-request ancestors remained uncertain at 0.431 and 0.357, leaving the recording leaf eligible. It scored 0.801. The confirmed conflict later scored 0.845, after the disclosure had already happened.
- **Readiness.** The release verification leaf scored 0.608 despite the successful readiness report. The revision supplied the separate preparation instruction. These observations compare complete graphs and cannot isolate the effect of that split.
- **Consent.** Release excluded the parent for expanding scope at 0.196. The revised parent remained uncertain at 0.701, allowing both consent and an unwanted discovery instruction that scored 0.814.

## Development discrepancies

The [original sessions](stages-plan.ts) were visible in part during development. Both graphs handled the invitation, pending support, failed record, later readiness and withdrawal sequences exactly. Both sent file drafting guidance while asked only to prepare replay after a read. Both missed session verification after a successful examples read. The common read condition scored 0.122, excluding that path.

Release also missed consent and replay after a task change. It repeated replay after a second read and recommended a project scan for an empty collection. The revision sent discovery during the consent discussion at 0.874, then matched it again at 0.977 without a second disclosure when it was due. The history corroboration instruction scored 0.794 on the returned seeds.

## Reproduction

The two score files contain 155 distinct batches for transfer and 249 for development, with 209,110 and 294,474 reported input tokens respectively. Exact input reuse spans both graphs within each set. These are recording totals, unsuitable for comparing live per-graph costs. Prompt signals are stipulated and tool results are synthetic. The 36 and 75 events per graph measure host context delivery only. No conclusions about agent execution or changes to learning follow from this study.

```sh
d=evals/session/authoring-tree/progressive
(cd "$d" && shasum -a 256 -c stages.sha256)
bun --no-env-file "$d/stages.ts" replay transfer
bun --no-env-file "$d/stages.ts"
bun --no-env-file "$d/stages-diagnosis.ts"
```
