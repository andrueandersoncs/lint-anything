// Read-only review of current rule wording. Only reviewed previews enter
// the request. There are no selectors, cache writes or changes to rules.
import { scenarioQuestion } from "../session/scenario.ts"
import { withModel } from "../session/model.ts"
import type { ModelTrace } from "../src/model-trace.ts"
import { withTrace } from "../src/trace-scope.ts"
import type { Life } from "./trace-types.ts"

type Preview = NonNullable<Life["preview"]>

export function comparisonRequest(group: Preview[]) {
  // Keep the display name in the local preview and its position in the
  // trace label. Neither the filename nor a digest belongs on the wire.
  const state = JSON.stringify({rules:group.map(({rule,...item},index)=>({index,...item}))})
  const questions = []
  // Groups of four are reviewed individually and then together, once
  // for each pair of groups. A combined batch compares across groups only.
  const cross = group.length > 4
  for (let i = 0; i < Math.min(group.length, 4); i++) {
    if (!cross) questions.push(scenarioQuestion(
      `An incidental detail limits rule ${i} to one incident`, `Narrow scope [${i}]`))
    for (let j = cross ? 4 : i + 1; j < group.length; j++) questions.push(
      scenarioQuestion(`Rules ${i} and ${j} impose the same obligation in the same situation`, `Equivalent [${i},${j}]`),
      scenarioQuestion(`Following rule ${i} would violate rule ${j} in a situation where both apply`, `Conflict [${i},${j}]`)
    )
  }
  return {state, questions}
}

export async function compareLibrary(groups: Preview[][], signal: AbortSignal) {
  const batches: ModelTrace[] = []
  try {
    await withTrace((kind, step) => {
      if (kind === "model") batches.push(step as ModelTrace)
    }, () => withModel(async ask => {
      for (const group of groups) {
        signal.throwIfAborted()
        const {state, questions} = comparisonRequest(group)
        await ask(state,questions)
      }
    }, 120_000, signal))
    return { batches }
  } catch {
    return { batches, error: "Comparison stopped. Check the model configuration and any failed requests." }
  }
}
