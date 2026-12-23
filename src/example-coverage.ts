// Only definite outcomes count. A session supplies the last label on each
// trace, while a file supplies one label per selected line or item.
export function coversOutcomes(labels: readonly (string | undefined)[], minimum = { violation: 1, pass: 1 }) {
  const counts = { violation: 0, pass: 0 }
  for (const label of labels) {
    if (label === "violation" || label === "pass") counts[label]++
  }
  return counts.violation >= minimum.violation && counts.pass >= minimum.pass
}
