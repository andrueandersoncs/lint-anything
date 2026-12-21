import {comparePeers} from "../peers.ts"
import {quietReport,replay} from "../../../../session/replay.ts"
import {beforeDiagnosis} from "../../authoring-tree/evaluation/baseline.ts"
import broad from "./broad.json"
import narrow from "./narrow.json"
import { graph,prior,expand } from "./graph.ts"
import verified from "./verified.json"

await comparePeers(import.meta.dir,prior,graph,verified,"finding-rule",beforeDiagnosis,[],{},async(suites,review,before)=>{
  for (const [candidate,peer,keys] of [
    [broad,"guide-two",["1af5a769d9c4c289"]],
    [narrow,"rule-false-positive",["48b1304081ff3cf6","3f47d95d92e81fae","69d6fa1f8dd22603"]]
  ] as const) {
    const differences=quietReport()
    try {
      await replay(expand(candidate),suites,review(),differences,"Trial",{before})
      throw Error("Previously rejected graph has changed")
    }catch(error){
      if(!(error instanceof Error)||error.message!==keys.length+" unexpected prefix decisions")throw error
    }
    const changed=differences.filter(line=>line.includes(" | Preserve "))
    const verdict=candidate===broad?"inapplicable | inconclusive":"inconclusive | inapplicable"
    if(!Bun.deepEquals(changed,keys.map(key=>["Trial",peer,key,"Preserve "+verdict].join(" | "))))
      throw Error("Unexpected peer changes "+changed.join(", "))
  }
})
