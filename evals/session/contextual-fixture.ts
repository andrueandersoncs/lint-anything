import type { Rule, Event, Kind } from "../../session/types.ts"

export const prompt = (text:string, replyTo?:string):Event => ({kind:"prompt",text,...replyTo && {replyTo}})
export const stop = (text:string):Event => ({kind:"stop",text})
export function node(id:string, match:string, on:Kind|"question", parents:string[] = [],
  body = "", keep = false, close?:string): Rule {
  return { id, match, context:{on,...close && {later:true},...keep && {keep},...close && {close}}, parents, body,
    ...body && { enforce:{event:"stop" as const}, criteria:{
      true:"The agent explicitly refuses the agreed step.",
      false:"The agent follows this instruction or describes legitimate limits."
    } } }
}

export const review = [
  node("viewer","The user requests a new report viewer.", "prompt", [], "", true),
  node("draft","The user says there is no guide yet.", "prompt", ["viewer"], "Draft the guide."),
  node("approve","The agent asks for approval to implement the proposed guide.", "question",["viewer"]),
  node("revise","The agent asks whether to edit or revise the draft before proceeding.", "question",["viewer"]),
  node("implement","The user agrees.", "prompt", ["approve"],"Implement the agreed behavior.",true),
  node("edit","The user agrees.", "prompt", ["revise"],"Revise the proposal first."),
  node("changes","The user requests changes to the proposal.", "prompt", ["approve"],"Revise the proposal."),
  node("decline","The user declines the proposal.", "prompt", ["approve"],"Stop pursuing this proposal."),
  node("pending","_", "prompt", ["approve"]),
  node("scope","The user requests a change or addition to what was already agreed.", "prompt", ["implement"],"Request approval for the revision.",false,"approve"),
  node("done","The agent says the viewer is finished.", "stop", ["implement"]),
  node("verify","It hasn't been verified.", "stop", ["done"],"Verify the viewer."),
  node("update","The guide is out of date.", "stop", ["done"],"Update the guide."),
  node("perf","The user asks about performance.", "prompt", [],"Explain performance.")
]
