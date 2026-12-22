// Fictional data kept separate from the project's records. Populate enough
// rules to exercise searching, ranking and pagination in a large repository.
const top = [
  ["thin-routes", "Keep pricing decisions out of route handlers.", 48],
  ["error-context", "Keep the original error when adding context.", 36],
  ["shared-dates", "Use the shared date formatter in customer emails.", 29],
  ["no-flag-parameters", "Choose separate methods for different operations.", 24],
  ["test-behavior", "Test observable behavior instead of implementation details.", 22],
  ["currency-precision", "Store monetary amounts in minor units.", 19],
  ["validate-webhooks", "Verify the signature before processing an event.", 17],
  ["single-tax-source", "Read regional tax rates from the tax service.", 15]
]
const scopes = ["accounts", "billing", "cart", "catalog", "checkout", "delivery", "discounts", "fulfillment",
  "inventory", "invoices", "orders", "payments", "pricing", "products", "receipts", "refunds", "returns", "shipping"]
const checks = [
  ["boundary-validation", "Validate external input at the service boundary."],
  ["audit-changes", "Record who made each change to customer data."],
  ["use-repository", "Keep database access in the repository."],
  ["event-contracts", "Publish events using the shared schema."],
  ["redact-logs", "Omit customer details from logs."],
  ["typed-errors", "Return a domain error for an invalid operation."],
  ["stable-identifiers", "Reference records by their permanent ID."],
  ["explicit-timezone", "Specify a time zone when comparing dates."],
  ["api-pagination", "Paginate collections returned by the API."],
  ["shared-fixtures", "Build test data with the shared fixtures."],
  ["access-checks", "Check ownership before returning private records."],
  ["adapter-boundary", "Call external providers through their adapters."]
]

export function sample(onFix) {
  const today = new Date().toISOString().slice(0, 10)
  const date = age => new Date(Date.parse(today) - age * 86400000).toISOString().slice(0, 10)
  const lessons = [], fixes = [], daily = new Map()
  let seed = 71
  const random = n => Math.floor(((seed = seed * 16807 % 2147483647) / 2147483647) * n)
  const entries = [...top]
  for (const scope of scopes) {
    for (const [name, summary] of checks) entries.push([scope + "/" + name, summary, Math.floor(random(100) ** 3 / 125000)])
  }
  for (const [i, [rule, summary, total]] of entries.entries()) {
    const age = i < top.length ? 65 + random(60) : random(155)
    const discoveredAt = i % 5 === 4 ? null : date(age)
    lessons.push({ rule, active: i % 21 !== 19, summary, discoveredAt })
    const counts = { rule, total, week: 0, month: 0, quarter: 0 }
    for (let n = 0; n < total; n++) {
      const days = random(age + 1)
      if (days < 7) counts.week++
      if (days < 30) counts.month++
      if (days < 90) {
        counts.quarter++
        const day = date(days)
        daily.set(day, (daily.get(day) ?? 0) + 1)
        onFix?.(rule, day)
      }
    }
    fixes.push(counts)
  }
  return { project: "checkout-api", today, lessons, fixes, sessions: sampleSessions(date),
    daily: Array.from(daily, ([day, count]) => ({ day, count })) }
}

function sampleSessions(date) {
  const pr = {
    rule: "ready-for-review", version: "348ec5b52106ee11", learned: 1, repeats: 0,
    applicable: 4, disclosed: 4, receipts: 0, delivered: 0, passed: 1, conclusive: 4,
    proposals: 0, pending: 0, unevaluated: 0, inconclusive: 0, uncertain: 0, missing: 0,
    violations: 3, interventions: 3, intercepted: 1, corrected: 0
  }
  const verify = {
    rule: "verify-latest-edit", version: "ac095a2dfa7e95d9", learned: 1, repeats: 1,
    applicable: 8, disclosed: 7, receipts: 0, delivered: 0, passed: 4, conclusive: 6,
    proposals: 0, pending: 1, unevaluated: 0, inconclusive: 0, uncertain: 0, missing: 1,
    violations: 2, interventions: 1, intercepted: 0, corrected: 1
  }
  const both = [pr, verify]
  return {
    instructions: {
      [pr.rule]: {
        version: pr.version, condition: "You ask your agent to open a pull request.",
        instruction: "Open pull requests ready for review."
      },
      [verify.rule]: {
        version: verify.version, condition: "Your agent has edited code and is about to report the result.",
        instruction: "Run checks on the latest edit before reporting success."
      }
    },
    versions: { total: both, quarter: both, month: both, week: [pr] },
    samples: [
      { rule: pr.rule, version: pr.version, day: date(2), breach: "request:draft:bafe552a",
        intervention: "request:draft:bafe552a", correction: "result:ready:0a27c62f" },
      { rule: pr.rule, version: pr.version, day: date(3), breach: "request:draft:1a70c120",
        intervention: "request:draft:1a70c120", correction: null },
      { rule: pr.rule, version: pr.version, day: date(5), breach: "request:draft:3f6c1d82",
        intervention: "request:draft:3f6c1d82", correction: null },
      { rule: verify.rule, version: verify.version, day: date(12), breach: "stop:response:8c200c91",
        intervention: "stop:response:8c200c91", correction: "stop:response:acfa2101" },
      { rule: verify.rule, version: verify.version, day: date(16), breach: "stop:response:6b91fb0e",
        intervention: null, correction: null }
    ]
  }
}

// Fictional conversations are available only in the example project.
const prompts = {
  "thin-routes": "Same thing with the delivery fee here. Pricing decisions belong in the pricing service. The route should just ask for the total.",
  "error-context": "Can we keep the original error as the cause? Otherwise we lose the stack trace when we add that context.",
  "shared-dates": "Use the shared date formatter in this receipt. All our customer emails should show dates the same way.",
  "no-flag-parameters": "Why is there a boolean to switch between preview and send? Give each operation its own method.",
  "currency-precision": "Please keep the amount in cents until we display it. We’ve had rounding issues with fractional dollars.",
  "validate-webhooks": "Verify the webhook signature before we do anything with that event, even for retries.",
  "single-tax-source": "Let’s get the rate from the tax service. We shouldn’t keep a second copy of the regional rates here."
}

export function sampleReview({ rule, summary, discoveredAt }) {
  if (!discoveredAt) return null
  const pricing = rule === "thin-routes"
  const at = discoveredAt + "T14:29:00Z"
  const session = (offset, agent, quote) => {
    const time = new Date(Date.parse(at) - offset * 60_000)
    const seed = Array.from(rule).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, offset)
    const id = seed.toString(16).padStart(8, "0") + "-ce32-4b54-903b-" + time.getTime().toString(16).padStart(12, "0")
    return { session: id, id, agent, at: time.toISOString(), quote }
  }
  const feedback = []
  if (pricing) feedback.push(session(3 * 1440 + 208, "Claude Code",
    "Can we move that VIP discount out of checkout? I don’t want the route doing the math here."))
  const scope = rule.split("/")[0]
  feedback.push(session(12, "Codex", prompts[rule] ?? "For " + scope + ", let’s follow the convention we discussed. " + summary))
  return { at, automatic: true, feedback, verifiedBy: feedback.at(-1).session }
}

function fix(file, start, reason, head, removed, added, tail) {
  const before = [head, removed, tail].join("\n")
  const after = [head, added, tail].join("\n")
  const end = start + before.split("\n").length - 1
  return { location: `src/${file}.ts:${start}-${end}`, start, end, reason, before, after }
}

const recent = {
  "thin-routes": [
    fix("routes/shipping", 18, "The route set its own $50 threshold for free shipping.",
      "export function shipping(cart) {", "  const fee = cart.total >= 50 ? 0 : 5",
      "  const fee = pricing.shipping(cart)", "  return Response.json({ fee })\n}"),
    fix("routes/renewal", 31, "The renewal handler calculated a loyalty discount.",
      "export function renewal(plan) {", "  const total = plan.years > 2 ? plan.price * 0.9 : plan.price",
      "  const total = pricing.renewal(plan)", "  return Response.json({ total })\n}"),
    fix("routes/returns", 12, "The returns endpoint deducted a flat restocking fee.",
      "export function refund(order) {", "  const amount = order.paid - 8",
      "  const amount = pricing.refund(order)", "  return Response.json({ amount })\n}")
  ],
  "error-context": [
    fix("billing/charge", 42, "The new error discarded the payment provider’s original failure.",
      "try {\n  await gateway.charge(invoice)\n} catch (cause) {", '  throw new Error("Charge failed")',
      '  throw new Error("Charge failed", { cause })', "}"),
    fix("orders/sync", 16, "Copying the error message lost the original stack trace.",
      "try {\n  await syncOrders()\n} catch (cause) {", '  throw new Error("Sync failed: " + cause.message)',
      '  throw new Error("Sync failed", { cause })', "}")
  ],
  "shared-dates": [
    fix("email/dispatch", 6, "The dispatch email used the server’s date format.",
      "export function dispatch(order, locale) {", "  const day = order.sentAt.toLocaleDateString()",
      "  const day = formatDate(order.sentAt, locale)", '  return "Shipped on " + day\n}'),
    fix("email/reminder", 24, "The payment reminder always formatted dates in US English.",
      "export function reminder(bill, locale) {", '  const due = bill.dueAt.toLocaleDateString("en-US")',
      "  const due = formatDate(bill.dueAt, locale)", '  return "Payment due " + due\n}')
  ]
}

export function sampleFixes(rule) {
  if (!Object.hasOwn(recent, rule)) return []
  const days = new Set()
  sample((name, day) => { if (name === rule) days.add(day) })
  return [...days].sort().reverse().slice(0, recent[rule].length)
    .map((day, i) => ({ day, ...recent[rule][i] }))
}
