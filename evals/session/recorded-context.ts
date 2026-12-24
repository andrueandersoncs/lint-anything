// These studies keyed every answer to a batch containing the old verdict
// window. Reproduce the original experiment without assigning those scores
// to a different question. Current execution is tested by regression/turns.
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, resolve } from "node:path"

const migration = "1abc31159ebfa463dc41ccd2545919add2c355b0"
const recovery = "00e654782763885ce5517bcce9f03e05c4bc2aa9"
const beforeScenarios = "f9d21c71dbf1e22764de954f6a32c0bc6fbfaccf"
const sources = {
  "experience/follow-through": [beforeScenarios],
  "experience/verdict-isolation": [beforeScenarios],
  "contextual-live": [migration],
  // The second study added recovery and development rules, examples and
  // delivery checks. Replay both graphs with their original assertions.
  "contextual-project": [migration, recovery],
  "experience/review-cache": [recovery],
  "experience/draft": [recovery]
}

export async function recordedContext(study:keyof typeof sources, args:string[] = []) {
  for (const source of sources[study]) {
    const snapshot = await mkdtemp(join(tmpdir(),"context-recording-"))
    const script = "evals/session/"+study+".ts"
    console.error("Historical model replay",study,source)
    try {
      const files = ["session","timeline","src","package.json","evals/session/contextual-fixture.ts",script]
      if (study === "contextual-project") {
        // The paired baseline reads an earlier graph with git show.
        await Bun.$`git clone --quiet --shared --no-checkout . ${snapshot}`
      }
      if (study !== "contextual-live") {
        files.push(".lint-anything/session",".lint-anything/examples/session",
          "evals/session/authoring-tree/decision.ts","evals/session/incremental-plan.ts",
          "evals/session/incremental-domains.ts","evals/session/incremental-software.ts")
      }
      await Bun.$`git archive ${source} ${files} | tar -xf - -C ${snapshot}`
      // Test the checked-out recordings. A changed or absent ledger must fail.
      const recordings = [...new Bun.Glob("contextual-*.json").scanSync({cwd:import.meta.dir})]
      if (study === "experience/follow-through" || study === "experience/verdict-isolation")
        recordings.push(study+".json")
      if (study === "experience/draft") recordings.push("experience/draft.json","experience/draft-scores.json")
      for (const file of recordings)
        await symlink(join(import.meta.dir,file),join(snapshot,"evals/session",file))
      await symlink(resolve("node_modules"),join(snapshot,"node_modules"))
      await Bun.$`bun --no-env-file ${script} ${args}`.cwd(snapshot)
    } finally { await rm(snapshot,{recursive:true,force:true}) }
  }
  process.exit(0)
}

// This group recorded the exact request, sometimes through an installed
// package. Rebuild that revision in isolation. Use the checked-out ledgers
// so a missing or edited score still fails. Never run a live experiment here.
export async function replayBeforeScenarios(path:string, options:{install?:boolean, revision?:string} = {}):Promise<never> {
  const revision = options.revision ?? "334f433661d6dd0f77aa0703def86347f17644b4"
  const script = relative(process.cwd(),path)
  const args = Bun.argv.slice(2)
  if (args.some(arg=>["live","--live","--record","--full"].includes(arg))) throw Error("Offline replay only")
  const snapshot = await mkdtemp(join(tmpdir(),"recorded-scenarios-"))
  console.error("Historical model replay",script,revision)
  try {
    await Bun.$`git clone --quiet --shared --no-checkout . ${snapshot}`
    await Bun.$`git archive ${revision} | tar -xf - -C ${snapshot}`
    for (const file of new Bun.Glob("evals/session/**/*.json").scanSync({cwd:snapshot})) {
      await rm(join(snapshot,file))
      await symlink(resolve(file),join(snapshot,file))
    }
    await symlink(resolve("node_modules"),join(snapshot,"node_modules"))
    if (options.install) {
      await Bun.$`bun --no-env-file run build`.cwd(snapshot).quiet()
      await Bun.$`bun --no-env-file pm pack --ignore-scripts --quiet`.cwd(snapshot).quiet()
    }
    await Bun.$`bun --no-env-file ${script} ${args}`.cwd(snapshot)
  } finally { await rm(snapshot,{recursive:true,force:true}) }
  process.exit(0)
}
