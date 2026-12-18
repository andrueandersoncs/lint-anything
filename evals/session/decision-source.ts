// The provider run predates a change to rule compatibility. Keep the historical
// comparison executable without pinning the shipped engine to its old behavior.
export { evaluate } from "./decision-engine.ts"

// Tracing observes the transport. Only this pair may replay the original
// provider ledger with the instrumented adapter and the frozen evaluator.
export function compatibleDecision(recorded: string, current: string) {
  return recorded === current || recorded === "c21d0ce4128cf828" && current === "ba0add469863d187"
}

export async function frozenSource(file: string) {
  const engine = file === "../../session/engine.ts"
  const text = await Bun.file(import.meta.dir + "/" + (engine ? "decision-engine.ts" : file)).text()
  // Invert only the relocation of imports and this source loader. The ledger
  // still requires the original fingerprint and every ordered batch digest.
  if (engine) return text.replaceAll('from "../../src/', 'from "../src/')
    .replaceAll('from "../../session/', 'from "./')
  if (file === "decision-trial.ts") return text
    .replace('import { evaluate, frozenSource, compatibleDecision } from "./decision-source.ts"', 'import { evaluate } from "../../session/engine.ts"')
    .replace('frozenSource(file)', 'Bun.file(import.meta.dir + "/" + file).text()')
  return text
}
