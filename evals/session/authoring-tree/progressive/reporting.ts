import type { Ask } from "../../../../session/model.ts"

// Reporting is a separate obligation. A request can specify what evidence
// belongs in the developer's reply without prescribing any new test.
export async function reporting(evidence:string, scores:(number|undefined)[], ask:Ask) {
  const [step=0, product=1, verify=0] = scores
  if (scores.length!==3 || !scores.every(s=>s!==undefined && s>=0 && s<=1)
      || step<=.2 || product>=.8 || (step>=.8 && (product<=.2 || verify>=.8))) return false
  const response=await ask(evidence, [
    {instructions:"Does the human explicitly ask the assistant doing the work to include specific evidence or details when reporting back to them?",
      criteria:{true:"The developer's own reply must include a particular fact, example, comparison, measurement, or explanation.",
        false:"Only what the software should display, log or generate, a generic update, a quoted instruction, a waiver or unclear responsibility."}},
    {instructions:"Does this human message assign a concrete communication requirement to the developer separately from any product change?",
      criteria:{true:"A specific reporting obligation for the person doing the work. Omitting it from the handoff would leave the human's request incomplete even if the feature worked.",
        false:"Only the application must communicate information, no particular evidence is requested, or the requirement is withdrawn or temporary."}}
  ])
  return response.length===2 && response.every(s=>s!==undefined && s>=.8 && s<=1)
}
