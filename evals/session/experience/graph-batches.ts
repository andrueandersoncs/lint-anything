// Run from the project root. The recordings belong to this complete graph,
// including development rules. This is an offline replay of Gemini scores.
import { replayBeforeScenarios } from "../recorded-context.ts"
await replayBeforeScenarios(import.meta.path)
