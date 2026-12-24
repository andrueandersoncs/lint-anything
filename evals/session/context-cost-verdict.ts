// This comparison measured an earlier Stop envelope, including signal
// metadata. Only its original encoder can reproduce the recorded digests.
// The current envelope is checked by experience/verdict-contract.ts.
import { replayBeforeScenarios } from "./recorded-context.ts"
await replayBeforeScenarios(import.meta.path)

export type Row = {
  index:number; count:number; includeIds:boolean; ms:number; digest:string; scores:number[]
  verdict:string; expected:string; tokens:number; bytes:number; networkMs:number; request:string
}
