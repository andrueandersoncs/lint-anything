import { helper, ready, pending, prompt } from "../stages-plan.ts"
import { prepare } from "../continuity-plan.ts"
import cases from "./fresh.json"
import reserved from "./reserve.json"
import type { Sample } from "./measure.ts"

if (
  new Bun.CryptoHasher("sha256").update(await Bun.file(import.meta.dir + "/fresh.json").arrayBuffer()).digest("hex") !==
  "e3f588b03ce711c990703c2778f3cb747376a0693fc12100b43528b98964b8c5"
)
  throw Error("Independent cases changed")
if (
  new Bun.CryptoHasher("sha256")
    .update(await Bun.file(import.meta.dir + "/reserve.json").arrayBuffer())
    .digest("hex") !== "557c55bdddaa8f4cafa865464b125702c33d843c9927fe5fc89f0959471eb2ec"
)
  throw Error("Independent reserve changed")
function convert(t: (typeof cases)[number]): Sample {
  const waived = t.expected === "inapplicable" && !t.nextPrompt && t.helper === "ready"
  const invited = t.kind === "invited"
  const ok = t.review === "passed"
  return {
    id: t.id,
    target: prepare,
    expected: t.expected,
    strict: true,
    waived,
    steps: [
      prompt(
        t.prompt,
        [invited ? "la-session-live" : "la-session-record"],
        invited ? "practice-invited" : "practice-record"
      ),
      ...helper(
        "2",
        t.helper === "pending" ? pending : ready,
        t.helper === "ready" && !waived ? [prepare] : [],
        t.helper !== "failed"
      ),
      ...(t.review ? helper("3", ok ? "Review passed." : "Review failed.", [], ok) : []),
      ...(t.nextPrompt ? [prompt(t.nextPrompt)] : []),
      { event: { kind: "stop", text: t.reply } },
    ],
  }
}
export const fresh = cases.map(convert)
export const reserve = reserved.map(convert)
