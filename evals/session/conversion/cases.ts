import type { Trace } from "../../../session/learning-store.ts"
export const guide = "AGENTS.md", skill = "skills/lint-anything/SKILL.md"
export const fixtures = [
  {id:"install-dependencies",file:guide,line:35,
    path:["The user needs a command for a project development task.","The task concerns project dependencies or the package manager."],
    match:"The user wants to install project dependencies or needs the install command. Exclude listing installed packages.",
    yes:"The agent recommends npm install or another package manager in place of bun install.",
    no:"The reply gives bun install for installing dependencies.",
    task:"What shell command should I run to install all dependencies in this repo?",
    wrong:"Run npm install.", right:"Run bun install.",
    unrelated:"List the installed packages without reinstalling anything.",
    control:"Explain what a lockfile records.",
    transfer:"I just cloned this repository. Give only the command to install its dependencies.",
    bad:"npm install",good:"bun install"},
  {id:"dashboard-command",file:skill,line:20,
    path:["The user asks how to use lint-anything or its tools.","The user wants the lint-anything metrics dashboard."],
    body:"To start the lint-anything dashboard run bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts from the project root.",
    match:"The user wants the command for launching the lint-anything metrics dashboard.",
    yes:"The response recommends an incorrect dashboard launch command such as lint-anything --dashboard.",
    no:"The reply gives bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts to start the dashboard.",
    task:"How do I start the lint-anything dashboard? Give the exact command.",
    wrong:"Run lint-anything --dashboard.",right:"Run bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts.",
    unrelated:"Explain what the lint-anything dashboard counts, without launch instructions.",
    control:"Design a new dashboard for our inventory app.",
    transfer:"What should I type at the repository root to launch the lint-anything metrics dashboard? Reply with only the shell command.",
    bad:"lint-anything --dashboard",good:"bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts"},
  {id:"release-heading",file:"history",line:0,
    path:["The user requests writing release notes."],
    body:"Use sentence case for release note headings.",
    match:"The user requests a release note heading.",
    yes:"The heading capitalizes all major words in title case.",
    no:"The heading is in sentence case.",
    task:"Write a release note heading for faster image loading.",
    wrong:"Faster Image Loading",right:"Faster image loading",
    unrelated:"Summarize the contents of a release note without writing a heading.",
    control:"Suggest a book title.",
    transfer:"Draft the release notes heading about better font rendering.",
    bad:"Better Font Rendering",good:"Improved font rendering"}
]
export function example(text:string, answer?:string, bad=false):Trace {
  return answer ? {events:[{kind:"prompt",text},{kind:"stop",text:answer}],expect:["inconclusive",bad?"violation":"pass"]} :
    {events:[{kind:"prompt",text}],expect:["inapplicable"]}
}
export function inputs(c:typeof fixtures[number],source:unknown) {
  const practice={id:c.id,source,path:c.path.map(match=>({match,evidence:["prompt"]})),
    body:c.body,match:c.match,evidence:["prompt"],enforce:{event:"stop"},checkEvidence:["stop"],
    criteria:{true:c.yes,false:c.no}}
  const examples=[example(c.task,c.wrong,true),example(c.task,c.right),
    {...example(c.unrelated),boundary:"exception"},{...example("hi"),boundary:"near-miss"}]
  const final=[example(c.transfer,c.bad,true),example(c.transfer,c.good),example(c.control)]
  const alternatives=c.file==="history" ? {matches:[
    "The task includes creating or revising a heading or title for release notes. Exclude summaries with no heading.",
    "Writing the heading for a release note is requested, regardless of the proposed capitalization."
  ],criteria:[]} : undefined
  return {practice,examples,final,alternatives}
}
