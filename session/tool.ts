import { runHook } from "./runtime.ts"

await runHook("tool").catch(() => {})
