// A local replay verifies the archived outcome, including any known failures.
// Default and live invocations also require the experiment's promotion gate.
// Call only after verifying the exact measurements against the frozen record.
export function eligibility(name: string, passed: boolean) {
  console.log(name, passed ? "met its criteria" : "INELIGIBLE")
  if (!passed && Bun.argv[2] !== "reproduce") process.exitCode = 1
}
