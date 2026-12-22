// A host session identifies a conversation. A history identifies the sequence
// of events currently in force in that conversation. A new session has a new
// cache row. A rewind can replace history without replacing the session.
import { hash } from "./rules.ts"
import type { Hook } from "./types.ts"

export interface History {
  generation?: string
  rollout?: string
  abandoned?: string[]
  step?: number
  input?: string
  stamp?: string
  interrupt?: string
}

// Codex uses the thread ID as its initial rollout ID. thread/revert appends a
// distinct rollout ID. A relocated log with the same ID is still a resume.
export function codexRollout(path: string, session: string) {
  if (!session) return
  if (path.endsWith("-" + session + ".jsonl")) return session
  const suffix = /_([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\.jsonl$/i.exec(path)
  if (suffix && path.slice(0,suffix.index).endsWith("-" + session)) return suffix[1]
}

export function historyBoundary(hook: Hook, current: History = {}, hasEvents = false) {
  const prompt = hook.event?.kind === "prompt"
  const next = {...current}
  let reason: string | undefined
  if (hook.host === "codex") {
    const id = hook.rollout ?? (hook.transcript && codexRollout(hook.transcript,hook.session))
    if (id) {
      const rollout = hash(id)
      if (current.rollout && current.rollout !== rollout) {
        // Only a new prompt can switch the active history. A late result,
        // interrupt or replay of a superseded prompt cannot switch it back.
        if (!prompt || id === hook.session || current.abandoned?.includes(rollout))
          return {stale:true} as const
        next.abandoned = [...current.abandoned ?? [],current.rollout]
        reason = "Codex switched to a new version of this conversation."
      } else if (!current.rollout && hasEvents && prompt && id !== hook.session) {
        // An older installation may have stored a prefix with no rollout ID.
        reason = "Codex supplied a revised history with no verified prior version."
      }
      next.rollout = rollout
    }
  } else if (hook.host === "claude" && hook.rewind && hook.canceled) {
    if (hook.id && current.interrupt === hash(hook.id)) return {stale:true} as const
    next.interrupt = hook.id && hash(hook.id)
    reason = "Claude Code reported a conversation rewind."
  } else if (hook.host === "antigravity" && !prompt) {
    // An asynchronous stop for a displaced prompt cannot close the new one.
    if (current.stamp && hook.promptStamp && current.stamp !== hook.promptStamp ||
        current.input && hook.lastInput && current.input !== hash(hook.lastInput))
      return {stale:true} as const
  } else if (hook.host === "antigravity" && prompt) {
    const index = /^prompt:(\d+)$/.exec(hook.id ?? "")
    const step = index && Number(index[1])
    const input = hook.event?.text && hash(hook.event.text)
    if (step !== null && Number.isSafeInteger(step)) {
      // PreInvocation repeats during execution. Only the first invocation
      // of a human prompt reaches this branch. Step reuse can mean a retry
      // of the same delivery or a new message replacing an earlier one.
      const replaced = step === current.step && (input !== current.input ||
        !!hook.promptStamp && !!current.stamp && hook.promptStamp !== current.stamp)
      if (current.step !== undefined && (step < current.step || replaced))
        reason = "Antigravity moved back to an earlier conversation step."
      next.step = step
    } else delete next.step
    next.input = input
    next.stamp = hook.promptStamp
  }
  return {next, reason} as const
}
