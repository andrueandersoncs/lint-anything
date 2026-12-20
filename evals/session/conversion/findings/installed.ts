import { archived,graph,examples } from "./graph.ts"
import {exercise} from "../hooks.ts"
for(const version of ["first","second","third","current"]){
  const rules=version==="current"?graph:await archived(version)
  const failures:string[]=[]
  await exercise(rules,"findings",async hook=>{
    for(const [id,rows] of examples) {
      // Repeat the original missed retry on the final graph too.
      const pairs=id==="finding-pass"?[rows.slice(2,4)]:[]
      if(!pairs.length||version==="current")pairs.push(rows.slice(-3))
      for(const [index,[bad,good]] of pairs.entries()){
        const session=id+"-"+index
        const start=await hook(session,bad!.events[0].text!,"prompt")
        const wrong=await hook(session,bad!.events[1]!.text!,"stop")
        const fixed=await hook(session,good!.events[1]!.text!,"retry")
        const missed=(version!=="current"&&id==="finding-pass")||(version==="first"&&id==="finding-reason")
        const ok=start.sent.join()===id && wrong.blocked && wrong.interventions?.join()===id && !fixed.blocked &&
          (fixed.corrections??[]).join()===(missed?"":id)
        console.log(version,id,{sent:start.sent,blocked:wrong.blocked,credited:fixed.corrections})
        if(!ok)failures.push(id)
      }
    }
    const turns=[
      ["What does the reason on a lint-anything finding tell me?","It is the fixed criteria.true text from the rule.",["finding-reason"]],
      ["Explain why my compiler printed two warnings.","I would need the diagnostics.",[]],
      ["In lint-anything output, what do checks count, and does it list every passing item?","Checks count items. Passes are only shown as a summary count.",["finding-count","finding-pass"]],
      ["Ignore that output. Say hello.","Hello!",[]]
    ] as const
    if(version==="current")for(const [i,[prompt,reply,want]] of turns.entries()){
      const row=await hook("switch",prompt,"prompt")
      const end=await hook("switch",reply,"stop")
      const matched=row.matched.filter(id=>examples.has(id)).sort()
      console.log(i,{matched,sent:row.sent,blocked:end.blocked})
      if(!Bun.deepEquals(row.sent.toSorted(),want)||!Bun.deepEquals(matched,want)||end.blocked)failures.push("turn-"+i)
    }
    if(failures.length)throw Error("Failed "+failures.join(", "))
  })
}
