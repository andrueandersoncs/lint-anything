---
select: |
  bun -e '
    for await (const path of new Bun.Glob("src/routes/**/*.ts").scan(".")) {
      const source = await Bun.file(path).text()
      if (!source.trim()) continue
      console.log(JSON.stringify({id: path, path, lines: [1, source.trimEnd().split("\n").length], text: source}))
    }'
criteria:
  "true": "The route decides a price, discount or fee itself."
  "false": "The route delegates pricing, handles HTTP concerns, or only formats an already determined price for display."
---
Each item is a TypeScript API route. Decide whether it breaks the rule below.

Rule: Keep pricing decisions out of route handlers. A handler must not compute a discount, decide eligibility for free shipping, or choose a fee. Calling a pricing service, validating input, choosing an HTTP status, and returning a result are fine. Formatting a price for display is allowed when the amount is already determined. If the handler sets a price, applies a discount or chooses a fee, formatting the result does not excuse that decision.
