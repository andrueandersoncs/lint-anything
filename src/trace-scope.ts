import { AsyncLocalStorage } from "node:async_hooks"

// The hook/viewer supplies the sink. Importing the model from the CLI or
// library neither loads the dashboard nor accesses its configuration/store.
type Recorder = (kind: string, data: object) => void
let scope: AsyncLocalStorage<Recorder> | undefined

export function withTrace<T>(record: Recorder, run: () => T): T {
  scope ??= new AsyncLocalStorage<Recorder>()
  return scope.run(record, run)
}

export function tracing() {
  return scope?.getStore() !== undefined
}

export function trace(kind: string, data: object) {
  // A failing collector must never change a live hook's decision.
  try { scope?.getStore()?.(kind, data) } catch {}
}
