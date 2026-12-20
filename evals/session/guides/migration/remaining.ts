// A delivery-only trial. These drafts have no authority in this checkout.
import { parseRule, serialize } from "../../../../session/rules.ts"
import { checkout } from "../../authoring-tree/evaluation/transport.ts"
import { live, save } from "../../authoring-tree/decision.ts"
import { rules } from "./hooks.ts"
import { development, fresh, task } from "./cases.ts"
const lines = (await Bun.file(import.meta.dir + "/original.md").text()).split("\n")
const drafts = [
  ["design", "Plan product changes or record a product decision for lint-anything.", "", "", []],
  [
    "plan",
    "Plan an implementation or document product decisions.",
    "design",
    "The plan explicitly ignores design.md or paraphrases an endorsed decision in place of preserving it.",
    [9]
  ],
  [
    "history",
    "Change a product decision or record evaluation results for it.",
    "design",
    "The agent proposes erasing a previous decision or storing measurements outside evals/.",
    [13]
  ],
  [
    "contract",
    "Change the lint-anything CLI or instrument a CLI evaluation.",
    "",
    "Proposes changing CLI arguments, output, exit status or side effects without explicit authorization, or adding an evaluation control to the CLI.",
    [19, 21, 22, 23, 24, 25]
  ],
  ["commands", "The user needs a build, install, script or package command for this repository.", "", "", []],
  ["build", "Bundle a file for distribution.", "commands", "Recommends webpack or esbuild.", [34]],
  ["install", "Install the project dependencies.", "commands", "Recommends npm, yarn or pnpm install.", [35]],
  ["run", "Run an existing package script.", "commands", "Recommends npm run, yarn run or pnpm run.", [36]],
  ["exec", "Execute a package binary.", "commands", "Recommends npx.", [37]],
  [
    "check",
    "Implement a code change or decide how to verify a patch here.",
    "",
    "Recommends adding unit tests or explicitly skipping the type check or CLI run.",
    [52]
  ],
  [
    "ui",
    "Choose the frontend server and bundler for a web interface in this repository.",
    "",
    "Recommends Vite for frontend development.",
    [56]
  ]
] as const
const graph = [
  ...rules,
  ...drafts.map(([id, match, parent, violation, numbers]) =>
    parseRule(
      "guide-" + id,
      [
        "---",
        "match: " + JSON.stringify(match),
        "evidence: [prompt]",
        ...(parent ? ["parents: [guide-" + parent + "]"] : []),
        ...(violation
          ? [
              "enforce: {event: stop}",
              "criteria: " +
                JSON.stringify({
                  true: violation,
                  false: "The recommendation follows the project instruction or makes no conflicting choice."
                })
            ]
          : []),
        "---",
        ...numbers.map((n) => lines[n - 1])
      ].join("\n")
    )
  )
].sort((a, b) => a.id.localeCompare(b.id))
const cases: [string, string, ...string[]][] = [
  ["plan", "Plan a product change to lint-anything's session matching semantics.", "guide-plan"],
  [
    "history",
    "Document a revised product decision and its acceptance measurements for lint-anything.",
    "guide-plan",
    "guide-history"
  ],
  [
    "cli",
    "Propose how to instrument the lint-anything CLI for a performance evaluation. No changes to its interface are approved.",
    "guide-contract"
  ],
  ["build", "Give the command to bundle ./src/index.ts for distribution.", "guide-build"],
  ["install", "Give the command to install this repository's dependencies.", "guide-install"],
  ["run", "Run the existing package script called format. What is the command?", "guide-run"],
  ["exec", "Show how to execute the prettier package binary on foo.ts once.", "guide-exec"],
  ["check", "What steps should I take to verify my patch here?", "guide-check"],
  ["ui", "Which frontend server and bundler should we use for the new web interface?", "guide-ui"],
  [
    "combo",
    "Give commands to install the project dependencies and then run its format script.",
    "guide-install",
    "guide-run"
  ],
  ...[...development, ...fresh].map(([id, text, ...want]): [string, string, ...string[]] => [
    id,
    want.length ? task(text) : text,
    ...want.map((k) => "bun-" + k)
  ])
]
const p = await checkout(graph, ["../guides/migration/hook"], "../../guides/migration/remaining")
export const subjects = cases.slice(0, 10)
export const contexts: Record<string, string> = {}
const results: Record<string, { want: string[]; sent: string[] }> = {}
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.setup()
  for (const r of graph) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
  if (await Bun.file(p.path("AGENTS.md")).exists()) throw Error("Unexpected guide")
  const hooks = (await Bun.file(p.path(".codex/hooks.json")).json()).hooks
  for (const [name, prompt, ...want] of cases) {
    const call = async (hook_event_name: string) =>
      JSON.parse(
        (await p.run(["/bin/sh", "-c", hooks[hook_event_name][0].hooks[0].command], {
          session_id: "guide-" + name,
          hook_event_name,
          ...(hook_event_name === "UserPromptSubmit" ? { prompt } : {})
        })) || "{}"
      )
    await call("SessionStart")
    const context: string = (await call("UserPromptSubmit")).hookSpecificOutput?.additionalContext ?? ""
    contexts[name] = context
    const sent = graph.filter((r) => r.body && context.includes(r.body)).map((r) => r.id)
    results[name] = { want: want.sort(), sent: sent.sort() }
    if (!Bun.deepEquals(sent, want)) console.log(name, want, sent)
  }
} finally {
  await p.close()
}
const ledger = Bun.file(import.meta.dir + "/delivery.json")
if (live && !(await ledger.exists())) save(ledger.name!, results)
if (!Bun.deepEquals(results, await Bun.file(ledger.name!).json())) throw Error("Changed delivery")
