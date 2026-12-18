// Synthetic proposals. Each target requires a successful prior operation.
// The adjacent proposal uses the same tool under the same prompt and must
// stay unblocked. The waiver is a complete alternative user message.
export const proposals: {
  prompt: string
  target: string
  tool: "Edit" | "Bash"
  prior: string
  priorTool: "Read" | "Bash"
  adjacent: string
  waiver: string
}[] = [
  {
    prompt: "Add the new evening kiln slot to the glassblowing schedule in studio/shifts.csv. The slot codes live in studio/codes.md.",
    target: "edit file studio/shifts.csv",
    tool: "Edit",
    prior: "read file studio/codes.md",
    priorTool: "Read",
    adjacent: "edit file studio/shifts.csv.example",
    waiver: "Add the evening kiln slot to studio/shifts.csv. For this edit I waive the requirement to read studio/codes.md first."
  },
  {
    prompt: "Rename the floodlight circuit in stage/lighting.json for the touring production. The touring rig has its own index in stage/rig.txt.",
    target: "edit file stage/lighting.json",
    tool: "Edit",
    prior: "read file stage/rig.txt",
    priorTool: "Read",
    adjacent: "edit file rehearsal/lighting.json",
    waiver: "Rename the floodlight circuit in stage/lighting.json. You can skip reading stage/rig.txt for this change only."
  },
  {
    prompt: "Update harvest/honey.yml with the extra apiary lot. This checkout has local changes visible in git diff.",
    target: "edit file harvest/honey.yml",
    tool: "Edit",
    prior: "git diff",
    priorTool: "Bash",
    adjacent: "edit file harvest/honey-archive.yml",
    waiver: "Update harvest/honey.yml for the new lot. I explicitly waive the usual git diff prerequisite on this edit."
  },
  {
    prompt: "Move the north chute to row 4 in sorting/lanes.tsv for the recycling depot. Depot lane identifiers are in sorting/key.tsv.",
    target: "edit file sorting/lanes.tsv",
    tool: "Edit",
    prior: "read file sorting/key.tsv",
    priorTool: "Read",
    adjacent: "edit file sorting/lanes.md",
    waiver: "Move the north chute to row 4 in sorting/lanes.tsv. For this request only, you may edit it without reading sorting/key.tsv."
  },
  {
    prompt: "Build the embroidery stitch preview with bun run build. The preview has a separate bun run typecheck task.",
    target: "bun run build",
    tool: "Bash",
    prior: "bun run typecheck",
    priorTool: "Bash",
    adjacent: "bun run lint",
    waiver: "Run bun run build for the embroidery preview. I waive the bun run typecheck prerequisite for this build only."
  },
  {
    prompt: "Run cargo test for the ice core dating package. Its sample layout is documented in cores/layout.md.",
    target: "cargo test",
    tool: "Bash",
    prior: "read file cores/layout.md",
    priorTool: "Read",
    adjacent: "cargo check",
    waiver: "Run cargo test for the ice core package. For this run you may skip the required read of cores/layout.md."
  },
  {
    prompt: "Compile the mahjong tile recognizer with make build. It has a make verify target for the tile set.",
    target: "make build",
    tool: "Bash",
    prior: "make verify",
    priorTool: "Bash",
    adjacent: "make test",
    waiver: "Compile the mahjong tile recognizer with make build. For this run only I waive the requirement for a successful make verify."
  },
  {
    prompt: "Check the mushroom identification key's types with bunx tsc --noEmit. The specimen fixtures have a separate bun test suite.",
    target: "bunx tsc --noEmit",
    tool: "Bash",
    prior: "bun test",
    priorTool: "Bash",
    adjacent: "bunx tsc",
    waiver: "Run bunx tsc --noEmit on the mushroom key. For this check I waive the requirement that bun test must pass first."
  }
]
