// These studies keyed every answer to a batch containing the old verdict
// window. Reproduce the original experiment without assigning those scores
// to a different question. Current execution is tested by regression/turns.
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const migration = "1abc31159ebfa463dc41ccd2545919add2c355b0"
const recovery = "00e654782763885ce5517bcce9f03e05c4bc2aa9"
const sources = {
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
    console.log("Historical model replay",study,source)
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
      if (study === "experience/draft") recordings.push("experience/draft.json","experience/draft-scores.json")
      for (const file of recordings)
        await symlink(join(import.meta.dir,file),join(snapshot,"evals/session",file))
      await symlink(resolve("node_modules"),join(snapshot,"node_modules"))
      await Bun.$`bun --no-env-file ${script} ${args}`.cwd(snapshot)
    } finally { await rm(snapshot,{recursive:true,force:true}) }
  }
  process.exit(0)
}
