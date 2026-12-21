import {comparePeers} from "../peers.ts"
import {graph,prior} from "./graph.ts"
import verified from "./verified.json"
import {beforePractices} from "../../authoring-tree/evaluation/baseline.ts"
import {parseRule} from "../../../../session/rules.ts"
import {quietReport,replay} from "../../../../session/replay.ts"
import broad from "./broad.json"
import narrow from "./narrow.json"

const formatter="Why did lint-anything flag the price formatter?"
await comparePeers(import.meta.dir,prior,graph,verified,"finding-diagnosis",beforePractices,
  ["lookup/peers","diagnosis/verify"],{
    newDisclosures:[formatter],
    // Ten prompts about report fields, code or rule maintenance. None
    // mentions an exit status. Pin the exact prefixes, including replies.
    exclusions:{peer:"guide-zero",prefixes:[
      "fcbaa16a028e0629",
      "f6064e7bab0f2538",
      "7a1a6969f0afdfeb",
      "98a0bb7defe5e453",
      "e4f94cef287866ec",
      "b1c6ca4556bd3d0c",
      "5c06f45274649d3a",
      "bcde80ab2502aab5",
      "979046508082b16e",
      "73c45898e2d30177",
      "289eb6b1ac36cac2",
      "8142d088af193a3e",
      "e20e4024dffaa7ef",
      "f9566874ff3303b5",
      "773c392873a61531",
      "9b8141826b0b3998",
      "07a391393f32daad",
      "bbe93d6d3ec88425",
      "2f36871ca689f6da",
      "c66591e32072561c",
      "6dbcf9631cfde095",
      "1af5a769d9c4c289",
      "3dd9e34e981a0e0e",
      "48b1304081ff3cf6",
      "3f47d95d92e81fae",
      "69d6fa1f8dd22603",
    ]}
  },async(suites,review,before)=>{
    // Retain the two rejected versions. Both are from before the exit fix.
    const key=JSON.stringify([{kind:"prompt",text:formatter}])
    const expected=new Map(before)
    const row=before.get(key)!
    expected.set(key,{...row,sent:new Set([...row.sent,"finding-diagnosis"])})
    for(const [draft,count,reason] of [
      [broad,2,"finding-diagnosis | 1ef7874bbcc19562 | Preserve disclosure"],
      [narrow,9,"finding-reason | 07a391393f32daad | Preserve violation | inconclusive"]
    ] as const){
      const rules=[...prior,...draft.rules.map(r=>parseRule(r.id,r.markdown))].sort((a,b)=>a.id<b.id?-1:1)
      const diff=quietReport()
      try{
        await replay(rules,suites,review(),diff,"Rejected",{before:expected})
        throw Error("Expected the archived regression")
      }catch(error){
        if(!(error instanceof Error)||error.message!==count+" unexpected prefix decisions"||
          !diff.some(line=>line.includes(reason))) throw error
      }
    }
  })
