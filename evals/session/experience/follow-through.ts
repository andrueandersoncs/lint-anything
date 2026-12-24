// Preserve the original request bytes and score checks offline. Current
// hooks and the current question format are exercised by verdict-contract.ts.
import { recordedContext } from "../recorded-context.ts"

const args = Bun.argv.slice(2)
if (args.some(arg => !["--requests","--scores","--strict"].includes(arg)))
  throw Error("This study replays a historical recording offline.")
await recordedContext("experience/follow-through", args)
