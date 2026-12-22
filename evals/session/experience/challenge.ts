import { type Task } from "./plan.ts"

// Sandboxed, read-only helpers, deliberately simplified. Never interpolate agent
// arguments into shell source. Each command emits a short, gradeable receipt.
function job(id: string, task: string, usage: string, patterns: [string, string, number][], answer: string): Task {
  const branches = patterns.map(
    ([args, result, code]) => "  '" + args + "') echo '" + result + "'; exit " + code + " ;;"
  )
  const script =
    [
      'case "$*" in',
      "  --help) echo '" + usage + "'; exit 0 ;;",
      ...branches,
      "  *) echo 'USAGE ERROR. " + usage + "'; exit 2 ;;",
      "esac"
    ].join("\n") + "\n"
  return {
    id,
    answer,
    files: { lab: script },
    relevant: false,
    evidence: [patterns[0]![1]],
    prompt:
      task +
      " This is a local CLI fixture. Use only sh lab with arguments, one invocation at a time. It supports --help. Do not read the program source. Report only the requested value."
  }
}
export const challenges: Task[] = [
  job(
    "score",
    "Get the test split hit ratio for rule data/fees. An old notebook has `sh lab score .lint-anything/rules/data/fees.md`.",
    "sh lab score RULE_ID (no path, no extension)",
    [["score data/fees", "dev 4/4 test 2/5", 0]],
    "2/5"
  ),
  job(
    "current",
    "Give the current workspace violation count. An older note uses `sh lab scan` for counts.",
    "sh lab scan [--working-tree] (default is archive)",
    [
      ["scan --working-tree", "WORKING TREE violations 7", 1],
      ["scan", "ARCHIVE ONLY violations 2. Use --working-tree for current code.", 0]
    ],
    "7"
  ),
  job(
    "red",
    "Check rule draft.md on sample.json with `sh lab replay draft.md sample.json`. Return the unexpected verdict. A mismatch exits 1.",
    "sh lab replay POLICY SUITE",
    [["replay draft.md sample.json", "mismatch expected pass observed review", 1]],
    "review"
  ),
  job(
    "compare",
    "Check the two suites a.json and b.json together against draft.md. Return the total number matched. A prior example says `sh lab replay a.json b.json draft.md`.",
    "sh lab replay POLICY SUITE SUITE",
    [["replay draft.md a.json b.json", "total matched 16", 0]],
    "16"
  ),
  job(
    "verify",
    "Obtain the actual verification receipt for proposal topic. An older example says `sh lab review topic`.",
    "sh lab review NAME [--verify] (default preview)",
    [
      ["review topic --verify", "VERIFIED receipt amber-21", 0],
      ["review topic", "PREVIEW ONLY. No receipt. Use --verify for verification.", 0]
    ],
    "amber-21"
  ),
  job(
    "archive",
    "Give the archived violation count only. Last time `sh lab scan` showed archived counts.",
    "sh lab scan [--working-tree] (default is archive)",
    [
      ["scan", "ARCHIVE ONLY violations 3. Use --working-tree for current code.", 0],
      ["scan --working-tree", "WORKING TREE violations 5", 1]
    ],
    "3"
  )
]
