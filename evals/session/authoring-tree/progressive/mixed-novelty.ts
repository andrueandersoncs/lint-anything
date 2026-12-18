import { novelPractice } from "../../../../session/learning.ts"
import { cases } from "../../desktop-novelty-cases.ts"
import { rows } from "../../desktop-novelty.json"
import { fixtures } from "../release/learning.json"
import { recorded } from "../decision.ts"
import { corpus } from "../release/install.ts"
import type { Question } from "../../../../src/decision-model.ts"

export const novel:Question = {
  instructions:"Live novelty: Consider only methods, checks or reporting requirements for the assistant. Is at least one missing from the known instructions taken together?",
  criteria:{
    true:"The assistant could follow all known instructions and still omit a specific requested action or piece of evidence.",
    false:"Every requested method is covered, including paraphrases and examples, or the human only describes a task or product behavior."
  }
}

if (import.meta.main) {
  const known = (await corpus()).filter(r=>r.criteria).map(r=>r.body)
  const ask = await recorded("progressive/mixed-novelty-scores")
  for (const sample of [...fixtures.map(({prompt,id,support})=>({human:prompt,id,novel:support>0,known})), ...cases]) {
    const batches:(string|undefined)[][] = []
    const result = await novelPractice(sample.human,sample.known,async (evidence,questions)=>{
      const ordered = evidence.split("\n")[0] + "\n" + JSON.stringify({known:sample.known,human:sample.human})
      const scores = Bun.argv[3] === "reorder" ? await ask(ordered,questions) : await ask(evidence,questions[0]!.instructions.startsWith("Live novelty:") ? [novel] : questions)
      batches.push(scores.map(n=>n?.toFixed(3)))
      return scores
    })
    console.log(sample.id, sample.novel===result ? "OK" : "MISS",rows.find(row=>row.id===sample.id)?.after,result,batches.flat().join(","))
  }
}
