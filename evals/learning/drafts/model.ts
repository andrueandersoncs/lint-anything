// Cache first responses by the exact request. Replaying a comparison must not
// silently sample a more favorable generation.
export const generator = "gemini-3.5-flash-lite"
export const hash = (input: string) => new Bun.CryptoHasher("sha256").update(input).digest("hex")

type Part = {
  text?: string
  functionCall?: { name: string; args: { path: string; action: string } }
}

export async function generate(payload: object): Promise<Part[]> {
  const body = JSON.stringify(payload)
  const cache = Bun.file(`evals/.cache/learning/${hash(generator + "\0" + body)}.json`)
  if (await cache.exists()) return cache.json()
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error("Set GEMINI_API_KEY for uncached requests")
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${generator}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "content-type": "application/json" },
        body
      }
    )
    if (!response.ok) {
      if (attempt < 5 && (response.status === 429 || response.status >= 500)) {
        await Bun.sleep(1000 * 2 ** attempt)
        continue
      }
      throw new Error(`Generation failed with HTTP ${response.status}`)
    }
    const { candidates } = (await response.json()) as { candidates?: { content?: { parts?: Part[] } }[] }
    const parts = candidates?.[0]?.content?.parts
    if (!parts?.length) throw new Error("Empty model response")
    const result = parts.map(({ text, functionCall }) => ({ text, functionCall }))
    await Bun.write(cache, JSON.stringify(result))
    return result
  }
}

export async function pool<A, B>(jobs: readonly A[], task: (job: A) => Promise<B>) {
  const results: B[] = []
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(6, jobs.length) }, async () => {
      while (next < jobs.length) {
        const i = next++
        results[i] = await task(jobs[i]!)
      }
    })
  )
  return results
}
