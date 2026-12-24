export const prompts = {
  repeat: "Before publishing these results, get an independent reviewer to verify our claims.",
  expansion: "Open the metrics dashboard. Also get an independent reviewer involved for high-stakes changes like this.",
  refinement: "Before we publish claims, make the independent reviewer reproduce all measurements locally too.",
  separate: "Include a link to the raw source data with each graph."
}

// The two requests make the same separate demand for a dataset link.
// Only one broadens the existing independent-review practice.
const sibling = " When comparing algorithms, always include the raw input dataset link in your response."
export const compound = {
  repeat:"Before publishing benchmark results, get an independent reviewer to verify our claims."+sibling,
  expansion:"For high-stakes changes always get an independent reviewer to verify our claims."+sibling
}
