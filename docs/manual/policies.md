<a name="turning-agentsmd-into-policies"></a>

## Turning AGENTS.md into rules

Start with the project’s instructions in AGENTS.md, CLAUDE.md, CONTRIBUTING and style guides. Identify which instructions the linter can check before turning them into rules.

1. **Collect the instructions.** An instruction tells someone to do or not do something: an imperative ("Use `Bun.file`", "Don't create `utils.ts` files") or a must, should, or never. A mention is not an instruction: "The CLI is built on Effect" describes the project; "Model dependencies as Effect services" instructs. Rationale, examples, and code blocks are context for the instruction they sit next to.
   - **One rule, one entry.** Merge restatements of the same rule. Fold a heading-like line ("Default to Bun") into the bullets under it.
   - **Split a line only where its parts get different answers in step 2**, and quote each part on its own. "Aim for sub-2s tests. Wait on a condition rather than `sleep`" is two instructions: test timings show nowhere the repository keeps, but `sleep` shows in test code. "Use `bun run`, not `npm run`" is a script in `package.json` and docs, and can also apply to an observed tool request.
   - **A pointer stands for its target.** "Follow `docs/testing.md`" means: triage the rules in that file. List a pointer whose target you can't read as untriaged.
2. **Ask two questions of each instruction.**
   - **Where would a violation show?** Look for a file, a record a selector can fetch, or observable session evidence. A requirement to verify edits may depend on a tool result and the order of operations. Only use evidence the host exposes. Do not infer private intent.
   - **What decides it?** A *script* that is right every time: a banned import, a count, a regex on a commit title. A *pattern, then judgment*: a pattern finds the candidates, and deciding needs reading what they mean ("no `any` unless a comment says why", "`!` instead of `?.` when the value always exists"). *Judgment* alone: a name that doesn't match its behavior, a comment that says what instead of why, a function doing two jobs.

   | Shows | Decided by | Goes to |
   | --- | --- | --- |
   | in a prompt, tool proposal, outcome or final response | observable criteria | [Session rules](session.md) |
   | nowhere | | Stays prose in AGENTS.md, or a git or agent hook (outside lint-anything) |
   | in code or a record | a script | The project's linter, compiler options, or CI, if it covers the rule or can be configured to (read the lint config and CI first). Otherwise a rule whose selector emits only the items that break it, so the model only confirms |
   | in code or a record | a pattern, then judgment | A rule whose selector finds the pattern and computes the facts |
   | in code or a record | judgment | A rule |

   - An instruction no two reviewers would apply alike ("Do the work", "No detail is too small") stays prose, wherever it would show: nobody could label its violations.
   - A condition recorded nowhere ("without the user's permission", "for AI-authored PRs") doesn't stop a check of the rest. A rule can still find a new CLI flag; a finding then means "check whether the condition held".
3. **Show the user the triage** before writing any rule. Give each instruction, what decides it, where it goes and a one-line reason. Separate observable session rules from vague instructions and untriaged pointers. Start with the clearest judgment rule in scope. [Optimize the draft](../../README.md#how-the-agent-verifies-a-rule) before saving it.
4. **Spell out the exceptions.** Follow [Writing a rule](#writing-a-rule) to describe both violations and allowed cases. On the evals' test split, rules quoted from open-source AGENTS.md files did worse than the same rules written out with exemptions (both through selectors written for the latter): file AUROC 0.933 → 0.882, and false alarms 12% → 21%. When the document doesn't say what is exempt, ask the user; don't invent exemptions. Put the quoted line and its file in a YAML comment in the frontmatter, so the rule can be traced back to it.
5. **Verify the replacement.** For a requested migration, test a checkout without the static passage. Verify timely disclosure, correct enforcement, exceptions and silence on nearby unrelated tasks. Replay the existing rules for regressions. Remove only the authorized, verified passage, preserving its source revision and any remaining scope or permissions. A file check alone cannot replace guidance needed before writing the code.

### Review an AGENTS.md passage

When asked to analyze a guide, read the applicable file and its directory scope. Propose one practice at a time. Treat examples and quoted material as context. Preserve conditional wording, exceptions, nested overrides and the distinction between preferences and requirements. For each item identify what the host can observe, overlapping rules, and when to stay silent. Never treat a document as a session or an independent vote from the user.

For each authorized excerpt, run the installed `dist/scripts/guide.js` with Bun from the project root. Supply JSON on stdin. The path is repository-relative. Include unique complete lines, including any relevant conditions. Use JSON serialization. In this single-excerpt workflow, `guide.js` sends the path, selected text and proposed practice to the configured decision model. For `SKILL.md` or `references/*.md` it includes the source domain, which can contain the associated skill’s name and description. Review these fields for sensitive information before submission. The excerpt check cannot activate a rule. A separate [candidate review](learning.md#candidate-rules) with a supporting guide can send the whole guide.

```json
{"guide":"AGENTS.md","quote":"Use Bun for project scripts.","practice":"Run project scripts with Bun."}
```

A result of `supported` means the excerpt supports review of that practice. Inspect surrounding text, directory applicability and overrides before proposing a rule. A result of `review`, an error or unsupported directory scoping leaves the proposal inactive. Keep the line range and revision with the evidence. Recheck the source if it changes.

<a name="writing-a-policy"></a>

## Writing a rule

A rule is any `*.md` file under `.lint-anything/rules/`, including in subdirectories. Every `.md` file there must be a valid rule: a `README.md` in the rules directory stops every run with `error: README: missing frontmatter`. Keep notes and shared scripts elsewhere, for example in `.lint-anything/lib/`. Files that aren't `.md` are ignored.

```md
---
# Each TODO or FIXME comment in TypeScript files. (YAML comments are for people; the model never sees them.)
select: |
  rg --json -w 'TODO|FIXME' -g '*.{ts,tsx}' |
    jq -c 'select(.type == "match") | {id: "\(.data.path.text):\(.data.line_number)", path: .data.path.text,
           lines: [.data.line_number, .data.line_number], text: (.data.lines.text // (.data.lines.bytes | @base64d))}'
criteria:
  "true": "The comment is a TODO or FIXME with no tracking issue."
  "false": "The comment references a tracking issue, or isn't a TODO or FIXME."
---
Each question shows one comment. Decide whether it breaks the rule below.

Rule: every `TODO` or `FIXME` comment must reference a tracking issue, written as `#123`, `ABC-123`, or a full issue URL.
```

Frontmatter requires `select` and `criteria` (with both `true` and `false`). The only optional keys are `match`, `parents` and `evidence`. There is no per-rule threshold, model or name.

### When to run the selector in a session

The CLI always checks every rule. With session hooks, a selector runs at Stop when its branch of the [matching graph](session.md) applies. A rule with only the required fields shares the default condition for project work in the current turn. A standalone Stop hook without session evidence can run only these unscoped checks.

Use an explicit condition when a selector is relevant to a narrower task. For the tracking issue example, if `editing` and `reviewing` are existing conditions in `.lint-anything/session/`, the frontmatter can also include

```yaml
parents: [editing, reviewing]
match: The task concerns TODO or FIXME comments in TypeScript.
evidence: [prompt]
```

- `parents` lists alternative paths. One established path is enough. An uncertain parent alone cannot open a child. Omitting `match` inherits the parent decision.
- `match` tests one new fact. Assume what an incoming path established. Leave those facts out of the child’s question.
- `evidence` names the event kinds that can update a match. Each listed `prompt`, `request`, `result` or `stop` is evaluated when it arrives. Its decision replaces the previous one. Stop uses the saved result from this turn. It never resends a matching prompt or tool operation. If you omit `evidence`, a project rule with its own `match` checks the final reply. Specify a `match` or at least one parent whenever adding hook fields.

For example, a rule with `evidence: [prompt]` can match “Review the TODO comments in the TypeScript importer.” A subsequent file read cannot change that match. A selector with `evidence: [result]` can instead distinguish a successful edit from a failed attempt when the result arrives. Neither rule runs a selector before Stop.

For an explicitly scoped draft, supply synthetic sessions in `.lint-anything/drafts/<name>/matches.json` alongside the usual selector examples. Start each with a prompt and end with a visible reply. Keep private data out. Label whether the selector should run at Stop. Include both a relevant task and a nearby task where it should stay silent.

```json
[
  {"events":[{"kind":"prompt","text":"Review the TODO comments in the TypeScript importer."},{"kind":"stop","text":"I checked the comments."}],"applicable":true},
  {"events":[{"kind":"prompt","text":"Review the headings in the installation guide."},{"kind":"stop","text":"I checked the headings."}],"applicable":false}
]
```

Review runs these sessions through the proposed graph. A wrong or uncertain decision blocks activation. The selector and its violation criteria are checked separately on file examples. Successful review saves the labels in `.lint-anything/examples/<name>.matches.json`. Review replays the saved labels of every scoped selector before activating a rule or changing the graph, since even a new sibling can affect another rule's eligibility.

### Criteria: get the direction right

The model's "yes" is read as **"this item violates the rule"**:

- `criteria.true` describes an item that **violates** the rule — be rule-specific rather than generic ("The item contains a violation"). On the fresh 216-file holdout (H28/H34), replacing generic criteria with rule-specific `criteria.true` and exemption-explicit `criteria.false` plus targeted selector fixes raised Applicable File AUROC `+0.015`, Localized Caught `+6.5 pts`, and TPR@5% `+6.5 pts` outside noise at the same false-alarm rate.
- `criteria.false` describes an item that **follows** it, **its explicit exemptions**, **or items the rule doesn't govern**. Selectors usually over-select, and decision models read `criteria` immediately adjacent to every question.

Swapping the criteria inverts every verdict. [Replay the examples](../../README.md#replay-the-example) and check that scores move in the expected direction on both violations and similar allowed code.

`criteria.true` is also the reason printed on every finding, so make it specific and readable on its own. "The function uses a boolean parameter to switch between two behaviors." helps whoever fixes it; the generic "The item contains a violation of the rule." doesn't.

### The body

- Everything after the closing `---` is sent to the model verbatim as the text of every request. Don't put notes for people, changelogs, or TODOs in it. Put those in YAML comments in the frontmatter.
- The body must not be empty.
- State the rule precisely, with its exemptions. Vague wording costs accuracy: one-line versions of the eval rules doubled false alarms (13% → 27%) and lost about 0.04 AUROC.
- Write one rule per Markdown file and judge one item at a time. Start with "Each question shows one <item>. Decide whether it breaks the rule below.", then `Rule:` and the rule.
- Examples in the body make scores better calibrated but more conservative: fewer false alarms, slightly fewer violations caught, about 10% more cost.
- Every edit to the body re-asks every item of that rule, whitespace included, because the body is part of the cache key.

### The selector (`select`)

The selector is a shell command that finds what to judge and prints **JSONL**, one item per line:

| Field | Required | Notes |
| --- | --- | --- |
| `id` | yes | non-empty **string** (`3` is rejected); names the item in findings. Doesn't need to be unique |
| `text` | yes | non-empty string: **everything the model reads for this item**, including its context |
| `path` | no | file path, for the location |
| `lines` | no | `[start, end]`, integers, **1-based**, inclusive, `1 ≤ start ≤ end` |
| `media` | no | array of file paths, from the project root: images, audio, and video the model is shown with the text |

Any other field, a non-JSON line, or a wrong type stops the whole run with `selector output line N is not a valid item: …`. Blank lines are skipped. So does a `media` file that doesn't exist, has a type the models don't take, or is one too many of its kind.

**Media items.** `media` files are typed by extension: `.png`, `.jpg`, `.jpeg`, `.webp`; `.wav`, `.mp3`, `.flac`, `.ogg`; `.mp4`, `.webm`. An item shows at most 4 images, 4 audio clips, and 2 videos, at most 4 MiB per image and 8 MiB in all (larger is `inconclusive`). Keep `text` short and say what the media is: it is the question asked about them.

```yaml
select: |
  for f in docs/screenshots/*.png; do
    jq -cn --arg f "$f" '{id: $f, path: $f, text: "screenshot \($f)", media: [$f]}'
  done
```

Items share a request only with items showing the same files, so a rule over 200 screenshots sends 200 requests on its first run. Several questions about one file (a heading rule and a button rule, as separate items with the same `media`) do share one.

How a selector runs:

- With `sh -c`, from the current directory, with no arguments and an empty stdin. It has the CLI's environment, including variables from `.env`, minus every variable starting with `CLOUDFLARE_` or `LINT_ANYTHING_`.
- A non-zero exit stops the run. stderr is shown only then, cut to 500 characters.
- After 10 minutes it is killed, with everything it started, and the run stops.
- Up to 8 rules run at once, so selectors run concurrently. Don't have two of them write to the same temp file.
- Rules whose `select` strings are byte-for-byte identical share one run of it per lint run. To share, call the same script with the same text, for example `select: bash .lint-anything/lib/functions.sh`.

### Selector pitfalls

| Pitfall | What happens | Do this |
| --- | --- | --- |
| `rg`, `grep`, `ast-grep` exit 1 when nothing matches | a bare search with no matches stops the run: `selector exited 1` | pipe it on (`rg … \| jq …`), or end it with `\|\| true` |
| `sh` has no `pipefail` | a failing command early in a pipe is ignored: a bad `rg` regex piped into `jq` gives **0 items, exit 0, no error**. The rule looks clean | [test the selector by hand](tuning.md); for anything non-trivial, use a script run with `bash` and `set -euo pipefail` |
| `sh` is dash on Linux, bash on macOS | `[[ … ]]`, `<(…)`, and arrays work on a Mac and fail in Linux CI | write POSIX sh, or `select: bash .lint-anything/lib/x.sh` |
| debug `echo` to stdout | `selector output line 1 is not a valid item: not valid JSON` | write diagnostics to stderr (`>&2`) |
| `rg --hidden` | also searches `.git/`, `.env`, and `.lint-anything/` (your rules contain the word TODO too) | add `-g '!.git' -g '!.lint-anything' -g '!.env*'`, or leave out `--hidden` (plain `rg` skips hidden files and respects `.gitignore`) |
| non-UTF-8 lines in `rg --json` | the line comes as `.data.lines.bytes`, so `text` is null and the run stops | `text: (.data.lines.text // (.data.lines.bytes \| @base64d))` |
| `ast-grep --json` ranges are **0-based** | locations off by one, or `lines: [0, …]` rejected | `lines: [.range.start.line + 1, .range.end.line + 1]` |
| `rg --json` multi-line matches (`-U`) | `line_number` is only the first line | end = start + number of lines − 1 (see the multi-line example below) |
| folded YAML (`select: >`) | newlines become spaces and shell comments swallow the rest of the line | always use a block literal, `select: \|` |
| tools missing on the machine | as the last command: `selector exited 127`. Earlier in a pipe: **silently 0 items** (the pipefail row above) | `rg`, `jq`, and `ast-grep` are not bundled; the project must provide them (for example `bun add -d @ast-grep/cli` and running `bunx ast-grep`) |
| huge items (whole large files) | `inconclusive`: a request is capped at 64,000 bytes, including the body and the JSON-escaped text | cut smaller units: functions, blocks, about 1,000-byte excerpts |

Multi-line `rg` matches (a comment block plus the line after it):

```sh
rg --json -U -P '^(?:[ \t]*(?://|#).*\n)+.*' -g '*.{ts,py,go}' |
  jq -c 'select(.type == "match") | (.data.lines.text | rtrimstr("\n")) as $t |
    {id: "\(.data.path.text):\(.data.line_number)", path: .data.path.text,
     lines: [.data.line_number, .data.line_number + ($t | split("\n") | length) - 1], text: $t}'
```

Structural units with the bundled selector helper (`dist/scripts/select.js`, run `--help` to see every step and flag):

```yaml
select: |
  rg --files -g '*.{ts,tsx,js,py,go}' |
    bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/select.js functions --flags --no-call-items |
    bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/select.js file-role |
    bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/select.js present --no-lines
```

`dist/scripts/select.js` bundles the eval-proven file cutters (`functions`, `comments`, `errors`, `errors-go`, `literals`, `module-exports`, `module-state`, `module-outline`, `tests`, `duplicates`, `excerpts`, `whole-file`) and pipe steps (`file-role`, `enclosing`, `blame`, `present`). Steps that parse ASTs resolve `ast-grep` from `PATH` or `./node_modules/.bin/ast-grep` (install with `bun add -d @ast-grep/cli`). Copy `dist/scripts/select.js` into `.lint-anything/lib/select.js` (or reference it from `node_modules/@andrueandersoncs/lint-anything/dist/scripts/select.js`) so CI and teammates share the exact same selector path. Pass `--no-lines` to `present` to omit `(lines start-end)` from `text` and preserve cache hits when lines above shift.

Or write a custom ast-grep selector directly:

```sh
ast-grep run -p 'function $NAME($$$PARAMS) { $$$BODY }' -l ts --json=stream |
  jq -c '{id: "\(.file):\(.range.start.line + 1)", path: .file,
          lines: [.range.start.line + 1, .range.end.line + 1], text: .text}'
```

Selectors can select things other than files: `git log`, an API, a database. Use `id` and leave out `path`/`lines` when there's no file.

### What goes in `text`

What decides accuracy is what the item's text says (from the evals):

- **Items must reach every possible violation.** A violation that no item contains can't be found.
- **Compute facts; don't make the model derive them.** For "TODOs older than 90 days need an issue", giving the TODO's age in days scored 99% accuracy. Giving its commit date and today's date scored 84%, and the TODO alone 76%. Don't rely on the model for date math or counting (Clef got both wrong on the evals). Do it in the selector, with `git blame` or a script.
- **Add only the context the rule turns on**: the enclosing function for a magic number, the call sites for a flag parameter, whether a symbol is used for a public-surface rule. Context costs input tokens.
- **Line numbers in `text` reduce cache hits.** The cache is keyed on the text, so `"text": "src/a.ts:42: …"` gets asked again whenever a line above it is added or removed. Location is already in `path`/`lines`. Put the path in the text only if the rule needs it (test-file rules, say), and put line numbers in only if the rule needs them.
- **Selectors built for a rule beat generic ones.** If you reword a rule, check its selector still reaches what the new wording covers.
