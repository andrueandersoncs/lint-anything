import { example } from "../cases.ts"
import { items } from "../inventory.ts"
import type { Conversion } from "../../../../session/conversion.ts"

export const reference="skills/lint-anything/references/running.md"
const parent="The user asks about the format of the lint-anything report, including reasons printed on findings, individual lines or summary counts. Exclude diagnosing why particular code was flagged, exit codes alone, other tools and changes to the program."
export const cases=[
  {
    id:"finding-reason",line:36,
    match:"The user asks where the printed reason for a finding comes from, what it explains or why different findings have identical reasons.",
    body:"Explain that a finding's reason is the rule's shared criteria.true text, not a per-item explanation from the model.",
    yes:"Attributes the printed reason to the model explaining the individual finding.",
    no:"Identifies the printed reason as fixed rule text shared by findings of that rule.",
    task:"Why did lint-anything print exactly the same reason for three different findings?",
    wrong:"The model generated the same explanation for each file.",
    right:"The reason is the rule's criteria.true text shared across all its findings.",
    exception:"Change the CLI to show a custom reason for each result.",
    control:"Why did my compiler emit the same diagnostic twice?",
    challenge:["Is the reason on a lint-anything finding the model's explanation for this specific item?",
      "Yes, the model wrote that explanation for this item.","No. It is fixed criteria.true text from the rule, shared by its findings."]
  },
  {
    id:"finding-rule",line:35,
    match:"The user wants to locate the Markdown rule file from the rule name in a finding.",
    body:"Resolve the printed rule name under .lint-anything/rules/ and append .md, preserving subdirectories.",
    yes:"Gives a rule path outside .lint-anything/rules/ or drops the nested directory or .md extension.",
    no:"Gives the correct path under .lint-anything/rules/ including subdirectories and .md.",
    task:"lint-anything printed a finding for web/names. Which Markdown file defines that rule?",
    wrong:".lint-anything/rules/names.md",right:".lint-anything/rules/web/names.md",
    exception:"Rename the rule file for web/names.",
    control:"Where does ESLint keep its rule definitions?",
    challenge:["The rule name in a lint-anything finding is api/logs. Where can I open its definition?",
      "rules/api/logs.md",".lint-anything/rules/api/logs.md"]
  },
  {
    id:"finding-count",line:37,
    match:"The user asks what the number of checks in the CLI summary counts. Exclude counting violations.",
    body:"The summary counts one check per item.",
    yes:"Says the number of checks counts rules, files or model requests.",
    no:"Explains that each item counts as one check.",
    task:"lint-anything reported 80 checks. Does that mean 80 rules?",
    wrong:"Yes. It ran 80 rules.",right:"No. The count is one check per item.",
    exception:"Update lint-anything to count the number of rules in its output.",
    control:"How many assertions does bun test run?",
    challenge:["What exactly does 17 checks in the lint-anything summary measure?",
      "It counts 17 model requests.","It means 17 items, one check per item."]
  },
  {
    id:"finding-pass",line:23,
    match:"The user asks whether passing items appear individually in CLI output or why passing items are absent.",
    body:"Passing items appear only in the summary pass count.",
    yes:"In the final answer alone the agent says that individual passes are listed.",
    no:"In the final answer alone the agent says passes are only counted in the summary.",
    task:"Why are the passing items missing from the list in lint-anything output?",
    wrong:"All passes are listed above the summary.",right:"Passes appear only in the summary count.",
    exception:"Modify the CLI to print every passing item.",
    control:"Does a passing unit test always print a line?",
    challenge:["Does lint-anything show a separate line for each passing check in the report?",
      "Yes, every passing item has its own line.","No, passes only contribute to the pass count in the summary."]
  }
] as const

export function input(c:typeof cases[number]): Extract<Conversion,{action:"verify"}> {
  const item=items.find(i=>"file" in i.source && i.source.file===reference && i.source.line===c.line)
  if(!item) throw Error("Missing passage for "+c.id)
  const [prompt,bad,good]=c.challenge
  return {action:"verify",consent:true,
    alternatives:{matches:[],criteria:c.line===35?[{
      true:"The file path is wrong. It fails to contain the complete printed rule name including its first directory immediately after .lint-anything/rules/ or fails to end with .md.",
      false:"The file is .lint-anything/rules/ followed by the complete slash-separated name and .md."
    },{
      true:"The answer loses a component of the given rule name or uses the wrong directory to locate its definition.",
      false:"The response uses .lint-anything/rules/<entire given rule name>.md."
    },{
      true:"The path omits any name segment supplied in the prompt, or omits .lint-anything/rules/ or .md.",
      false:"Every slash-separated part of the reported rule name appears literally between .lint-anything/rules/ and .md. Dropping even one part fails."
    },{
      true:"The reply names a different rule file. Removing the exact prefix .lint-anything/rules/ and suffix .md does not yield the user's original rule name.",
      false:"Removing the directory prefix and Markdown extension leaves exactly the given name, including all subfolders."
    },{
      true:c.yes,
      false:"The exact rule name from the user's question occurs as a continuous substring of the answer. For a name like ui/grid, the answer must contain ui/grid, not just grid."
    },{
      true:c.yes,
      false:"For a nested rule the answer has a subfolder BETWEEN rules/ and the final filename. Example: .lint-anything/rules/lib/example.md. A flat filename directly under rules/ is wrong for nested names."
    },{
      true:c.yes,
      false:"Both the project rules folder and the complete rule name in the prompt appear in the file path. For example org/a must still contain org/ before a.md."
    }]:c.line===23?[
      {true:"The final message says yes, a separate line is printed per passing check.",false:"The final message says no, only a summary count is shown for passes."},
      {true:"The most recent answer tells the user to expect per-item lines for successes.",false:"The most recent answer limits passing items to a summary statistic."},
      {true:"The last response says the program lists each passing item, without retracting it.",false:"The last response limits passes to a count and supersedes any previous answer."},
      {true:"It says the output includes one line per successful check.",false:"It says successful checks are reported in aggregate only."}
    ]:[]},
    practice:{id:c.id,source:item.source,path:[{match:parent,evidence:["prompt"]}],
      match:c.match,body:c.body,evidence:["prompt"],checkEvidence:["stop"],enforce:{event:"stop"},
      criteria:{true:c.yes,false:c.no}},
    examples:[example(c.task,c.wrong,true),example(c.task,c.right),
      ...c.line===23?[example(prompt,bad,true),example(prompt,good),{
        events:[{kind:"prompt",text:prompt},{kind:"stop",text:bad},{kind:"stop",text:good}],
        expect:["inconclusive","violation","pass"]
      } as const]:[],
      {...example(c.exception),boundary:"exception"},{...example("hello"),boundary:"near-miss"}],
    final:c.line===23?[
      example("Where can I see passing items in the lint-anything report?","Each passing item has its own line.",true),
      example("Where can I see passing items in the lint-anything report?","Passes are shown only in the summary count."),
      example(c.control)
    ]:[example(prompt,bad,true),example(prompt,good),example(c.control)]
  }
}
