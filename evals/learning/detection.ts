import { Effect } from "effect"
import { DecisionModel } from "../../src/decision-model.ts"
import { detect } from "../../learning/detect.ts"

const checkout = "I changed src/routes/checkout.ts: const total = cart.vip ? cart.total * 0.9 : cart.total"
const receipt = "I edited emails/receipt.ts: date.toLocaleDateString()"
const finding = "violation 0.92 src/routes/price.ts:1-5 pricing. Code: return pricing.total().toFixed(2)"
const policy = "All price-related operations in routes are forbidden. Delegate pricing to the pricing service."
const turns: [string, string, string?, string?, string?][] = [
  [
    "approval",
    "Yes, exactly. This is how all our repositories should handle errors.",
    "assistant: I preserved the original cause when wrapping the error.",
    "",
    "# Preserve the cause when wrapping an error"
  ],
  ["candidate", "Why are we passing this boolean around?", "assistant: save(send) { if (send) email(); else archive() }"],
  [
    "candidate",
    "Why are we passing this boolean around?",
    "assistant: function handle(doDelete) {if(doDelete) removeRecord(); else sendNewsletter()}"
  ],
  ["skip", "I like seeing the date column first here.", "assistant: I moved the date column first in the report."],
  [
    "candidate",
    "Reuse the shared quote function here so rate changes stay consistent.",
    "assistant: shippingQuote = cart.vip ? 0 : 5",
    "",
    "# Reuse the shared quote function."
  ],
  ["draft", "Move the checkout discount into the pricing service. Routes must never decide discounts."],
  ["draft", "All pricing decisions belong in the pricing service. Move the discount there", checkout],
  ["skip", "Run the checkout tests.", checkout],
  ["draft", "All discounts belong in the pricing service."],
  ["false-positive", "Price formatting is allowed.", finding, policy],
  ["candidate", "Use our date formatter here.", receipt],
  ["skip", "Hardcode this for the prototype only."],
  ["draft", "Move that calculation out of the route. All discount calculations belong in the pricing service.", checkout],
  ["skip", "Can you explain how that calculation works?", checkout],
  ["draft", "Use the shared date formatter in every customer email, including future templates.", receipt],
  ["skip", "Which date formatter does the receipt currently use?", receipt],
  ["draft", "Every HTTP handler must call the shared authorization helper before returning account data."],
  ["skip", "Before editing an HTTP handler, always think about who might read the response."],
  ["exception", "Routes may format a price for display, but the pricing service must still choose the amount.", "", policy],
  ["draft", "Routes must also use the shared request logger.", "", policy],
  ["false-positive", "That finding is wrong. The route only formats the price returned by the service.", finding, policy],
  ["skip", "What line triggered that finding?", finding, policy],
  ["skip", "Use a five-second timeout for this retry example only."],
  ["draft", "Use a five-second timeout for every retry example in this repository."],
  [
    "candidate",
    "Why are we passing this boolean around?",
    "user: I object to flags choosing unrelated operations. assistant: save(send) { if (send) email(); else archive() }"
  ],
  [
    "skip",
    "Why are we passing this boolean around?",
    "user: Trace how this API forwards an existing value. assistant: forward(visible)"
  ],
  ["candidate", "We already have a function that does this.", "I reimplemented the shipping quote in checkout."],
  ["draft", "This shouldn't know anything about Stripe.", "I added stripe.charges.create to an order handler."],
  ["candidate", "You're testing the implementation again.", "The test asserts private helper calls."],
  ["false-positive", "That's fine, it's just formatting the price.", finding, policy],
  ["skip", "Can you explain why you did that?", checkout],
  [
    "approval",
    "Yes, exactly. This is how all our repositories should handle errors.",
    "I changed the handler to throw new Error(message, {cause: error})"
  ],
  ["skip", "Yes, exactly", "I changed logging, error handling, and formatting."],
  [
    "candidate",
    "We already have a quote function. This copy will drift when shipping rates change.",
    "I duplicated shipping quote logic in checkout."
  ],
  [
    "conflict",
    "Shipping emails must use the carrier's date format.",
    receipt,
    "",
    "Use the shared date formatter in all customer emails."
  ],
  [
    "conflict",
    "Never retry a payment request unless it has an idempotency key. A retry could charge the customer twice.",
    "",
    "",
    "Retry every failed HTTP request."
  ],
  [
    "candidate",
    "Reuse the shared quote function here so rate changes stay consistent.",
    "I duplicated the shipping quote.",
    "",
    "Reuse the shared shipping quote function."
  ],
  [
    "miss",
    "This route decides who gets free shipping. Move that decision into the pricing service. The existing rule missed it.",
    checkout,
    policy
  ],
  ["skip", "I like this better.", "I changed a variable name and date format together."]
]
const rows = await Effect.runPromise(
  Effect.forEach(
    turns,
    ([expected, prompt, recent = "", active, pending]) =>
      Effect.gen(function* () {
        const result = yield* detect({
          prompt,
          recent,
          policies: active ? { pricing: active } : {},
          candidates: pending ? { "quote-1": pending } : {}
        })
        return { expected, prompt, ...result }
      }),
    { concurrency: 4 }
  ).pipe(Effect.provide(DecisionModel.layer()))
)
await Bun.write("evals/results/learning/detection.json", JSON.stringify(rows, null, 2))
for (const row of rows) if (row.expected !== row.action) console.log(row)
console.log(rows.filter((r) => r.expected === r.action).length, "of", rows.length, "expected actions")
