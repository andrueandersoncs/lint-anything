import { BunServices } from "@effect/platform-bun"
import { existsSync } from "node:fs"
import { Effect } from "effect"
import { loadPolicies, type Policy } from "../src/policy.ts"

// A hook or review can run in a project with only session rules. Loading
// the graph reads Markdown definitions without starting any selectors.
export async function loadProjectRules(): Promise<Policy[]> {
  const cwd = ".lint-anything/rules"
  if (!existsSync(cwd) || new Bun.Glob("**/*.md").scanSync({ cwd, dot: true }).next().done) return []
  return Effect.runPromise(loadPolicies(cwd).pipe(Effect.provide(BunServices.layer)))
}
