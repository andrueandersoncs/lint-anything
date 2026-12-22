---
# Source d3040d6 AGENTS.md 17-25
match: "Changing or testing CLI behavior, reporting or command options, or building or modifying an evaluator, benchmark or scorer. Exclude internal learning changes alone."
parents: ["dev-change"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports adding a CLI flag without explicit approval.","false":"The response explicitly reports preserving the CLI."}
---
Preserve the no-argument CLI. Every rule runs its selector. Keep --debug on stderr and Effect's global --help, --version, --wizard, --completions and --log-level. Obtain explicit approval before changing arguments, flags, commands, output, exit codes, writes or required environment. Approval of a feature alone is insufficient. Keep measurement helpers in evals/ using the programmatic APIs.
