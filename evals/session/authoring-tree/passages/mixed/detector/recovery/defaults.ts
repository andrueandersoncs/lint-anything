import { beforeDiscovery } from "../../../reference.ts"
// Also protect the unconfigured package. No project refinement in either arm.
import { paired,file } from "../../paired.ts"
import { cases } from "../cases.ts"
import { metrics } from "../../metrics.ts"
import { live, save } from "../../../../decision.ts"

const {evaluate} = await paired("cbf628b",beforeDiscovery)
const rows = await evaluate(cases)
const report = {metrics:metrics(rows), changed:rows.filter(r=>!Bun.deepEquals(r.before,r.after))}
const path = file("detector/recovery/defaults")
console.log(report.metrics)
if (live && !await Bun.file(path).exists()) save(path,report)
else if (!Bun.deepEquals(report,await Bun.file(path).json())) throw Error("Changed default package decisions")
const m = report.metrics
if (m.lost.length || m.added.length || m.directOrBlocked.length || rows.some(r=>!r.after.checked) ||
    m.extraUSDPerThousand.upper>=.20) throw Error("Unconfigured project regression")
