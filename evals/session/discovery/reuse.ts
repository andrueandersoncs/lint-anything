// Compare installed prompt hooks on two consecutive human messages. The
// disposable cold arm drops only the prior scores. Permissions, invitation
// history and existing support survive identically in both arms.
import { replayBeforeScenarios } from "../recorded-context.ts"
await replayBeforeScenarios(import.meta.path, {install:true})
