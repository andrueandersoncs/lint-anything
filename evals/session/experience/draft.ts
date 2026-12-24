// This trial contrasted identical questions in match and a retired entry
// field. Its responses belong to the original protocol. Exercise current
// authoring and verification with experience/loop.ts.
import { recordedContext } from "../recorded-context.ts"

if (Bun.argv.length > 2) throw Error("This study replays a historical recording offline.")
await recordedContext("experience/draft")
