import { maxTraceBytes } from "../timeline/trace-size.ts"

// Traverse from the live edge to the host's own turn boundary. A single
// record can span many chunks. Decode only after assembling its UTF-8 bytes.
export async function* transcriptLines(file: ReturnType<typeof Bun.file>) {
  const fragments: Buffer[] = []
  let size = 0
  for (let end = file.size; end > 0;) {
    const start = Math.max(0, end - 128 * 1024)
    const chunk = Buffer.from(await file.slice(start, end).arrayBuffer())
    if (chunk.length !== end - start) throw Error("Transcript changed during lookup")
    end = start
    let right = chunk.length
    while (right > 0) {
      const left = chunk.lastIndexOf(10, right - 1)
      const part = chunk.subarray(left + 1, right)
      size += part.length
      if (size > maxTraceBytes) throw Error("Incomplete transcript record")
      if (left < 0 && start) {
        fragments.push(part)
        break
      }
      const line = fragments.length ? Buffer.concat([part, ...fragments.reverse()],size) : part
      fragments.length = 0
      size = 0
      right = left
      if (line.length) yield line
    }
  }
}
