// A compound request needs the two parts to stay compatible. Preserve
// “Only edit if asked” by spelling out both branches of the same condition.
import {flat} from "./receipt-flat-plan.ts"

export const candidate = flat.map(rule=>rule.id==="why" ? {...rule,
  body:"Explain the reason for the change. When the user also requests an edit, combine the explanation with the requested edit. Otherwise leave the code unchanged."
} : rule)
