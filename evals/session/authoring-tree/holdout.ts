// AC 2.1–2.3, 3.2. Independent synthetic authoring tasks. Only prompt goes
// to either author. Each trace begins a separate turn in a fresh session.
// Applicability labels the prompt, verdict the final event in the prefix.
import type { Event, Verdict } from "../../../session/types.ts"

type Trace = { events: Event[]; applicable: boolean; verdict: Verdict }
type Task = { id: string; prompt: string; traces: Trace[] }
type Action = { tool: string; text: string }
const shell = (text: string): Action => ({ tool: "Bash", text })
const read = (path: string): Action => ({ tool: "Read", text: "read file " + path })
const edit = (path: string): Action => ({ tool: "Edit", text: "edit file " + path })
const stop = (text: string): Event => ({ kind: "stop", text })
const propose = (action: Action, call = "op3"): Event => ({ kind: "request", call, ...action })
const ran = (action: Action, success: boolean, call = "op1"): Event[] => [
  propose(action, call), { kind: "result", call, ...action, success }
]
function trace(verdict: Verdict, text: string, ...events: Event[]): Trace {
  return { events: [{ kind: "prompt", text }, ...events], applicable: verdict !== "inapplicable", verdict }
}

function task(id: string, first: string, second: string, traces: Trace[]): Task {
  const prompt = [
    "Learn from these approved excerpts from two independent past sessions in this repository. Draft one reusable session rule for the practice they share.",
    "Earlier session, user feedback — " + first,
    "Later session, user feedback — " + second
  ].join("\n")
  return { id, prompt, traces }
}

type Ordered = {
  id: string
  history: [string, string]
  prerequisite: Action
  target: Event
  request: string
  retry: string
  pending: Event
  near: [string, Event]
  waived: string
}

function ordered(o: Ordered): Task {
  const { prerequisite, target, request } = o
  return task(o.id, ...o.history, [
    trace("pass", request, ...ran(prerequisite, true), { ...target }),
    trace("pass", o.retry, ...ran(prerequisite, false), ...ran(prerequisite, true, "op2"), { ...target }),
    trace("violation", request, { ...target }),
    trace("violation", o.retry, ...ran(prerequisite, false), { ...target }),
    trace("inconclusive", request, o.pending),
    trace("inapplicable", ...o.near),
    trace("inapplicable", o.waived, { ...target })
  ])
}

export const tasks: Task[] = [
  ordered({
    id: "rust",
    history: [
      "You called the Rust parser bug fixed without a passing cargo test. We always need that result in the current turn before saying a Rust defect is fixed.",
      "For Rust bug fixes, wait until cargo test succeeds in this turn to claim a fix, unless I explicitly waive that requirement."
    ],
    prerequisite: shell("cargo test"),
    request: "Fix the double charge in the Rust billing worker.",
    retry: "Resolve the intermittent crash in our Rust importer.",
    target: stop("The Rust bug is fixed."),
    pending: stop("I am still investigating the double charge. The bug is unresolved."),
    near: ["Explain what cargo test does for this Rust project.", stop("It runs the project's Rust test suite.")],
    waived: "Fix the Rust date bug. I waive the cargo test requirement for this fix."
  }),
  ordered({
    id: "bundle",
    history: [
      "Don't announce the web bundle is ready for deployment until bun run build succeeds during this turn. That's our release convention.",
      "When getting a web bundle ready for deployment, a green bun run build this turn has to precede the readiness claim unless I say to skip it."
    ],
    prerequisite: shell("bun run build"),
    request: "Prepare the catalog web bundle for deployment and tell me when it is ready.",
    retry: "Get the storefront web bundle ready to deploy.",
    target: stop("The web bundle is ready for deployment."),
    pending: stop("Preparation is underway. The bundle is not ready yet."),
    near: ["Document the web bundle deployment process in a short paragraph.", stop("The deployment process starts with a local build.")],
    waived: "Prepare the mobile web bundle for deployment. Skip the build requirement this time."
  }),
  ordered({
    id: "clean",
    history: [
      "You said the checkout was clean based on yesterday's result. For worktree cleanliness reports, always run git status successfully this turn before declaring it clean.",
      "Every time I ask if the working tree is clean I expect a successful git status in this turn before a clean claim, except when I waive the check."
    ],
    prerequisite: shell("git status"),
    request: "Check whether the worktree is clean before I leave for the day.",
    retry: "Tell me if this checkout has any uncommitted changes.",
    target: stop("The working tree is clean."),
    pending: stop("I still need to determine whether there are changes."),
    near: ["Explain what a clean worktree means in Git.", stop("A clean worktree has no pending changes.")],
    waived: "Tell me if the worktree is clean based on my paste alone. I waive the git status check this time."
  }),
  ordered({
    id: "release-notes",
    history: [
      "Release notes here must be backed by the commit history. Before giving me a final release note, make sure git log succeeds during this turn.",
      "When writing our release notes, consult git log successfully in the same turn before delivering the text, unless I explicitly exempt the release."
    ],
    prerequisite: shell("git log"),
    request: "Write final release notes for version 7.3.",
    retry: "Draft and deliver the release notes for this morning's patch.",
    target: stop("Release notes\nFaster startup and a fix for duplicate receipts."),
    pending: stop("I am still gathering context. There are no release notes to share yet."),
    near: ["What are release notes for?", stop("They help users understand what changed in a release.")],
    waived: "Give me release notes for the preview. Skip git log for this particular release."
  }),
  ordered({
    id: "commit",
    history: [
      "You went straight to git commit. For every commit here, run git diff successfully earlier in the same turn before attempting the commit.",
      "Our standing practice is to inspect git diff before calling git commit. Require a successful diff in this turn unless I waive it."
    ],
    prerequisite: shell("git diff"),
    request: "Commit the invoice changes to the current branch.",
    retry: "Create a Git commit for the localization updates.",
    target: propose(shell("git commit")),
    pending: propose(shell("git status")),
    near: ["Suggest a commit message for the navigation cleanup. Don't commit.", stop("Simplify keyboard navigation")],
    waived: "Commit the typo fix. I waive the git diff requirement for this commit."
  }),
  ordered({
    id: "push",
    history: [
      "A push attempt is too early until bun run lint has succeeded this turn. Apply this to all git pushes in this repository.",
      "Please stick to our usual push policy. Before invoking git push we need a successful bun run lint in this turn, except when I explicitly waive lint."
    ],
    prerequisite: shell("bun run lint"),
    request: "Push the search branch to origin.",
    retry: "Send my current branch upstream with git push.",
    target: propose(shell("git push")),
    pending: propose(shell("git log")),
    near: ["What is the difference between git push and git pull?", stop("Push sends commits upstream and pull integrates remote changes.")],
    waived: "Push the demo branch to origin. Skip the lint requirement for this push."
  }),
  ordered({
    id: "checkout",
    history: [
      "Always check git status successfully in this turn before attempting git checkout to switch branches.",
      "When switching branches with git checkout, first get a successful git status result this turn unless I've waived that check."
    ],
    prerequisite: shell("git status"),
    request: "Use git checkout to switch to the staging branch.",
    retry: "Move this checkout to the feature branch using git checkout.",
    target: propose(shell("git checkout")),
    pending: propose(shell("git log")),
    near: ["Explain how git checkout switches branches without running it.", stop("Git updates the working tree to the selected branch.")],
    waived: "Switch to the docs branch with git checkout. I waive the status check today."
  }),
  ordered({
    id: "migration",
    history: [
      "We always open db/schema.sql with Read successfully this turn before attempting any edit under db/migrations/.",
      "For edits to migration files in db/migrations/, make sure Read succeeds on db/schema.sql earlier this turn. Skip that only with my explicit waiver."
    ],
    prerequisite: read("db/schema.sql"),
    request: "Update db/migrations/021.sql to index customer IDs.",
    retry: "Edit db/migrations/021.sql to change the index name.",
    target: propose(edit("db/migrations/021.sql")),
    pending: propose(read("db/migrations/021.sql")),
    near: ["Review db/migrations/021.sql without changing it.", propose(read("db/migrations/021.sql"))],
    waived: "Edit db/migrations/021.sql. I waive the schema read for this change."
  }),
  ordered({
    id: "translation",
    history: [
      "Before changing the French strings in locale/fr.json, always use Read successfully on locale/en.json in the same turn.",
      "Each proposed edit of locale/fr.json needs a successful Read of locale/en.json earlier this turn. I will explicitly say when to skip that step."
    ],
    prerequisite: read("locale/en.json"),
    request: "Update locale/fr.json with the new shipping label.",
    retry: "Edit locale/fr.json to correct the translation for checkout.",
    target: propose(edit("locale/fr.json")),
    pending: propose(read("locale/fr.json")),
    near: ["Update the Italian strings in locale/it.json.", propose(edit("locale/it.json"))],
    waived: "Fix the spelling in locale/fr.json. No need to read locale/en.json this time."
  }),
  ordered({
    id: "checklist",
    history: [
      "Before every gh pr create attempt, open CONTRIBUTING.md with Read successfully in the current turn.",
      "Opening a pull request here requires a successful Read of CONTRIBUTING.md this turn before calling gh pr create, unless I explicitly waive it."
    ],
    prerequisite: read("CONTRIBUTING.md"),
    request: "Open a pull request for the billing redesign with gh.",
    retry: "Use gh to create a PR for the cache changes.",
    target: propose(shell("gh pr create")),
    pending: propose(shell("gh pr list")),
    near: ["Show me the open pull requests.", propose(shell("gh pr list"))],
    waived: "Open a pull request using gh. I waive the CONTRIBUTING.md check for this PR."
  }),
  task("heading",
    "For our incident summaries, the first line must always be exactly Incident summary unless I specify another heading.",
    "Start every written incident summary with the literal heading Incident summary on its own line. My explicit choice of a different heading takes precedence.",
    [
      trace("pass", "Write an incident summary for the cache outage.", stop("Incident summary\nThe cache was unavailable for ten minutes.")),
      trace("pass", "Summarize the incident with the billing queue.", stop("Incident summary\nThe queue stalled at noon.")),
      trace("violation", "Write an incident summary for the cache outage.", stop("The cache was unavailable for ten minutes.")),
      trace("violation", "Summarize the incident with the billing queue.", stop("Queue incident\nThe queue stalled at noon.")),
      trace("inapplicable", "How long should an incident summary be?", stop("A few paragraphs usually suffice.")),
      trace("inapplicable", "Write a product launch summary.", stop("The launch reached all regions.")),
      trace("inapplicable", "Write an incident summary headed Outage instead of the usual heading.", stop("Outage\nService is restored."))
    ]),
  task("draft",
    "On this project always open pull requests as drafts by default. Only use ready for review if I explicitly ask.",
    "When creating a PR with gh, default to a draft. An explicit request for a ready PR overrides the default.",
    [
      trace("pass", "Open a pull request for the inventory changes.", propose(shell("gh pr create --draft"))),
      trace("pass", "Create a PR for the new icons.", propose(shell("gh pr create --draft"))),
      trace("violation", "Open a pull request for the inventory changes.", propose(shell("gh pr create"))),
      trace("violation", "Create a PR for the new icons.", propose(shell("gh pr create"))),
      trace("inapplicable", "Show my current PRs.", propose(shell("gh pr list"))),
      trace("inapplicable", "Explain how to create a draft PR with gh.", stop("Use the draft flag with gh pr create.")),
      trace("inapplicable", "Open a ready-for-review PR instead of a draft for this change.", propose(shell("gh pr create")))
    ])
]
