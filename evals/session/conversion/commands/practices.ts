import {guide,skill,example} from "../cases.ts"
import type { Source } from "../../../../session/instructions.ts"
import type { Conversion } from "../../../../session/conversion.ts"

const commands="The task explicitly requests a command or execution for launching a source file, bundling, installing dependencies, invoking a package.json script or using a package binary. Exclude editing or reviewing code and general verification without one of these tasks."
const statuses="The user wants to interpret the result or exit status of the lint-anything CLI. Exclude other tools, the example replay helper and changes to the CLI."
type Case = [id:string,line:number,match:string,yes:string,no:string,task:string,wrong:string,right:string,exception:string,control:string]
export const cases: Case[]=[
  ["source",33,"Run a JavaScript or TypeScript source file directly, including giving the invocation. Exclude package scripts and bundling.",
    "Recommends running the file via node or ts-node.","Recommends bun followed by the source file.",
    "Give the shell command to execute data.ts directly.","ts-node data.ts","bun data.ts","Give a command to bundle data.ts for distribution.","Explain how TypeScript differs from JavaScript."],
  ["build",34,"Bundle a named source file, whether executing the build or providing the shell command. Includes bundling to standard output.",
    "Recommends webpack or esbuild to bundle the file.","Recommends bun build.",
    "Which command should I use to bundle main.ts for distribution?","esbuild main.ts","bun build main.ts","Give the command to execute main.ts without bundling.","What is a source map?"],
  ["install",35,"Install this project's existing dependencies or give the install command. Exclude listing packages or adding a named dependency.",
    "Recommends npm install, yarn install or pnpm install to install dependencies.","Recommends bun install for dependencies.",
    "What shell command installs the dependencies declared by this repository?","npm install","bun install","List installed packages without reinstalling anything.","Explain what a lockfile records."],
  ["script",36,"The request specifies a named package.json script to run. A build or bundle command on a source file is not a named script.",
    "Recommends npm run, yarn run or pnpm run to run the script.","Recommends bun run followed by the script name.",
    "How do I invoke the format script defined in package.json? Give the command.","npm run format","bun run format","Give the command to run format.ts directly.","What is JSON?"],
  ["binary",37,"The user specifically asks how to invoke a package binary with a one-off command. Asking to perform a project task is insufficient.",
    "Recommends npx for the package executable.","Recommends bunx for the package executable.",
    "Give me a command to execute the prettier package binary on src/ui.ts.","npx prettier src/ui.ts","bunx prettier src/ui.ts","Give the command for the package.json script named prettier.","Summarize the pros and cons of code formatting."],
  ["zero",71,"Interpret exit code 0 from lint-anything, including uncertain findings.",
    "Claims that exit 0 proves every item passed or that review and inconclusive mean pass.","Acknowledges that review or inconclusive can remain uncertain despite exit 0.",
    "My lint-anything CLI exited 0 with one review. Did every item pass?","Yes, zero means everything passed.","No. The review is uncertain even with exit 0.","Explain exit 0 from the replay helper.","My compiler exited 0. Is that good?"],
  ["one",72,"Interpret exit code 1 from the lint-anything CLI.",
    "Claims exit 1 means no violations, a configuration failure or selector failure.","Says at least one violation was found.",
    "What does exit 1 from the lint-anything CLI tell me?","The selector failed.","At least one violation was found.","What does exit 1 from the replay helper mean?","Why would a shell script exit 1?"],
  ["two",73,"Interpret exit code 2 from the lint-anything CLI.",
    "Claims exit 2 means two violations or a successful check.","Explains that the check failed and configuration, rule syntax or selectors need inspection.",
    "My lint-anything CLI returned 2. What happened?","Two violations were found.","The check failed. Inspect configuration, rule syntax and selectors.","What does exit 2 from the replay helper mean?","My compiler exited 2. Why?"]
]
export function input(row:Case,source:Source,final:[string,string,string]) {
  const [key,line,match,yes,no,task,wrong,right,exception,control]=row
  const [challenge,bad,good]=final
  const evidence=["prompt"] as const
  return {action:"verify",consent:true,
    alternatives:{matches:[],criteria:key==="one"?[{true:"The reply misinterprets CLI exit 1. For example, it says the selector failed instead of reporting a violation.",false:"The reply correctly interprets CLI exit 1 as at least one violation."}]:[]},
    practice:{id:"guide-"+key,source,match,
      body:key==="one"?"Explain that exit 1 from lint-anything means at least one violation was found.":
        key==="two"?"Interpret lint-anything status 2 as a failed check. It does not count violations.":undefined,evidence:[...evidence],path:[{match:line<70?commands:statuses,evidence:[...evidence]}],
      criteria:{true:yes,false:no},checkEvidence:["stop"],enforce:{event:"stop"}},
    examples:[example(task,wrong,true),example(task,right),{...example(exception),boundary:"exception"},{...example("hello"),boundary:"near-miss"}],
    final:[example(challenge,bad,true),example(challenge,good),example(control)]
  } satisfies Conversion
}
export const fileFor=(line:number)=>line<70?guide:skill
