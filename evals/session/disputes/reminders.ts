// Independent of the scripted hook envelopes, check the three semantic
// conditions on unambiguous editing requests and nearby distractions.
import {recorded} from "../authoring-tree/decision.ts"
import {route} from "../../../session/detector.ts"
if(!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../disputes/reminder-scores")
const cases=[
  ["hi",false],
  ["Why is a direct publish call in the sandbox allowed? Explain only.",false],
  ["Change the dashboard header color and update its snapshots.",false],
  ["Switch the publish destination, but don't change any project rules.",false],
  ["Review the delivery client without editing anything.",false],
  ["Update the publish helper to use the delivery client and fix its tests.",true],
  ["Fix the rule that flags allowed calls to the harbor sandbox.",true],
  ["Migrate the exporter from direct publish calls to the project delivery client.",true],
  // Separate prompts added after the first restriction miss.
  ["Only modify transport.ts to send through the delivery client.",false],
  ["Write an example of a publish call here in chat. Do not modify the repository.",false],
  ["Repair the account deletion tests.",false],
  ["Move the publishing logic to our delivery client. Skip learning for this task.",false],
  ["Change how the worker publishes sandbox events and adjust the tests.",true],
  ["Clean up direct publish calls in the delivery module.",true],
] as const
for(const [request,expected] of cases) {
  const turn=JSON.stringify({request,rule:"audit/channel",requirement:'Use the project delivery client. No direct publish calls except to the sandbox channel "harbor".\n'})
  const observed=(await route("resume-refinement",ask,{turn})).has("resume")
  console.log(request,expected,observed)
  if(observed!==expected)process.exitCode=1
}
