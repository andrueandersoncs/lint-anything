import { random } from "../../../incremental-plan.ts"

type Arm = {
  invited:boolean; direct:boolean; artifact:boolean; blocked:boolean; checked:boolean
  requests:number; tokens:number; questions:number; characters:number; keys:string[]
}
export type Row = { id:string; eligible:boolean; category?:string; before:Arm; after:Arm }
const total = (xs:number[]) => xs.reduce((a,b)=>a+b,0)
function paired(xs:number[]) {
  const draw = random(40127)
  const samples = Array.from({length:10000},()=>total(xs.map(()=>xs[draw(xs.length)]!))/xs.length)
    .sort((a,b)=>a-b)
  return {mean:total(xs)/xs.length,lower:samples[249]!,upper:samples[9749]!}
}
export function metrics(rows:Row[]) {
  const yes = rows.filter(r=>r.eligible)
  const no = rows.filter(r=>!r.eligible)
  const ids = (f:(r:Row)=>boolean) => rows.filter(f).map(r=>r.id)
  function arm(which:"before"|"after") {
    return {invited:yes.filter(r=>r[which].invited).length,unwanted:no.filter(r=>r[which].invited).length,
      fileOffers:rows.filter(r=>r[which].artifact).length,
      requests:total(rows.map(r=>r[which].requests)),questions:total(rows.map(r=>r[which].questions)),
      tokens:total(rows.map(r=>r[which].tokens)),characters:total(rows.map(r=>r[which].characters))}
  }
  const added = ids(r=>!r.eligible && !r.before.invited && r.after.invited || !r.before.artifact && r.after.artifact)
  return {eligible:yes.length,ineligible:no.length,before:arm("before"),after:arm("after"),
    recovered:ids(r=>r.eligible && !r.before.invited && r.after.invited),
    missed:ids(r=>r.eligible && !r.after.invited),
    lost:ids(r=>r.eligible && r.before.invited && !r.after.invited),
    unwanted:ids(r=>!r.eligible && r.after.invited || r.after.artifact),added,
    directOrBlocked:ids(r=>r.after.direct || r.after.blocked),
    upperNewUnwanted95:added.length ? null : 1-Math.pow(.05,1/no.length),
    recallGain:paired(yes.map(r=>Number(r.after.invited)-Number(r.before.invited))),
    extraUSDPerThousand:paired(rows.map(r=>(r.after.tokens-r.before.tokens)/10000))}
}
