// A dispatch ID identifies a call in the parent. A completion ID identifies
// a turn in the child. The opaque assignment value is present on both sides.
// Match it exactly in memory. Never pair work by position, time or name.
import { lstat, opendir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { maxTraceBytes } from "../timeline/trace-size.ts"
import { hash } from "./rules.ts"
import type { Event } from "./types.ts"

type Activity = { type:string; kind?:string; agent_thread_id?:string; agent_path?:string }
type Assignment = { name:string; token:string }
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const rollout = /^rollout-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-([\da-f-]{36})(?:_([\da-f-]{36}))?\.jsonl$/i

function unique<T>(map:Map<string,T | undefined>, id:string, value:T) {
  map.set(id, map.has(id) ? undefined : value)
}

// Inspect only the directory containing the log supplied by the hook.
// A second file for one child is ambiguous. Bound file work at Stop.
async function siblings(dir:string, wanted:Set<string>) {
  const files = new Map<string,string | undefined>()
  let count = 0
  for await (const entry of await opendir(dir)) {
    if (++count > 4096) return new Map<string,string>()
    const match = rollout.exec(entry.name)
    if (match && wanted.has(match[1]!) && (!match[2] || uuid.test(match[2])))
      unique(files,match[1]!,join(dir,entry.name))
  }
  return files
}

export class AgentTurns {
  private readonly assignments = new Map<string, Assignment | undefined>()
  private readonly tokens = new Set<string>()
  private readonly repeated = new Set<string>()
  constructor(private readonly parent:string, private readonly turn:string) {}

  observe(call:any) {
    if (call?.type !== "function_call" || call.namespace !== "collaboration" ||
        call.internal_chat_message_metadata_passthrough?.turn_id !== this.turn ||
        typeof call.call_id !== "string") return
    try {
      const token = JSON.parse(call.arguments).message
      if (typeof token !== "string" || !token || call.status !== "completed") return
      if (this.tokens.has(token)) this.repeated.add(token)
      this.tokens.add(token)
      unique(this.assignments,hash(call.call_id),{name:call.namespace + call.name,token})
    } catch { /* Not an assignment */ }
  }

  async completed(transcript:string, results:Event[], items:Map<string,Activity | undefined>) {
    const wanted = new Map<string,Map<string,string>>()
    for (const result of results) {
      const call = result.call!
      const task = this.assignments.get(call)
      const item = items.get(call)
      const child = item?.agent_thread_id
      if (!task || task.name !== result.tool || this.repeated.has(task.token) ||
          !child || child === this.parent || !uuid.test(child) || !item?.agent_path || item.type !== "SubAgentActivity" ||
          item.kind !== (task.name === "collaborationspawn_agent" ? "started" : "interacted")) continue
      if (!wanted.has(child)) wanted.set(child,new Map())
      wanted.get(child)!.set(task.token,call)
    }
    const done = new Set<string>()
    if (!wanted.size) return []
    const files = await siblings(dirname(transcript),new Set(wanted.keys()))
    let remaining = maxTraceBytes
    for (const [child,tasks] of wanted) {
      const file = files.get(child)
      if (!file) continue
      try {
        const stat = await lstat(file)
        if (!stat.isFile() || stat.size > remaining) continue
        remaining -= stat.size
        const content = await Bun.file(file).slice(0,stat.size).text()
        for (const call of this.joinChild(content,child,tasks,items)) done.add(call)
      } catch { /* Missing, truncated or malformed child log */ }
    }
    return results.flatMap(e => done.has(e.call!) ? [e.call!] : [])
  }

  private joinChild(content:string, child:string, tasks:Map<string,string>, items:Map<string,Activity | undefined>) {
    const starts = new Map<string, string | undefined>()
    const ends = new Map<string, boolean | undefined>()
    const messages = new Map<string, {call:string; author:string} | undefined>()
    const claimed = new Map<string, string | undefined>()
    let path:string | undefined
    let historyStart = 0
    for (const line of content.split("\n")) {
      if (!line.includes("session_meta") && !line.includes("task_started") && !line.includes("task_complete") &&
          !line.includes("turn_aborted") && !line.includes("agent_message")) continue
      const {type,payload:p,ordinal} = JSON.parse(line)
      // Forks copy prior events, including the parent's session header.
      // Only the child's own history can establish a completion.
      if (historyStart && (!Number.isSafeInteger(ordinal) || ordinal < historyStart)) continue
      if (type === "session_meta") {
        const source = p.source?.subagent?.thread_spawn
        if (path || p.id !== child || p.parent_thread_id !== this.parent || p.cwd !== process.cwd() ||
            source?.parent_thread_id !== this.parent || !source.agent_path ||
            (p.agent_path !== undefined && p.agent_path !== source.agent_path)) return []
        if (p.forked_from_id !== undefined) {
          historyStart = p.subagent_history_start_ordinal
          if (p.forked_from_id !== this.parent || !Number.isSafeInteger(historyStart) || historyStart < 1) return []
        }
        path = source.agent_path
      }
      if (!path) return []
      if (type === "event_msg" && p.type === "task_started") {
        const a = p.turn_attribution
        unique(starts,p.turn_id,a?.parent_turn_id === this.turn && a.turn_id === p.turn_id
          ? a.initiating_agent_path : undefined)
      }
      if (type === "event_msg" && (p.type === "task_complete" || p.type === "turn_aborted"))
        unique(ends,p.turn_id,p.type === "task_complete")
      if (type !== "response_item" || p.type !== "agent_message" || p.recipient !== path) continue
      const meta = p.internal_chat_message_metadata_passthrough
      const id = meta?.turn_id
      if (typeof id !== "string" || !uuid.test(id) || !p.author) continue
      for (const [i,part] of p.content.entries()) {
        const origin = meta.content_item_metadata?.[i]?.provenance
        if (part.type !== "encrypted_content" || origin?.type !== "tool" || origin.namespace !== "collaboration") continue
        const call = tasks.get(part.encrypted_content)
        if (!call) continue
        unique(messages,id,{call,author:p.author})
        unique(claimed,call,id)
      }
    }
    const done:string[] = []
    for (const [id,msg] of messages) {
      if (!msg || !ends.get(id) || starts.get(id) !== msg.author || claimed.get(msg.call) !== id) continue
      const completed = items.get(hash("subagent-completed-" + id))
      if (completed?.type === "SubAgentActivity" && completed.kind === "completed" &&
          completed.agent_thread_id === child && completed.agent_path === path &&
          items.get(msg.call)?.agent_path === path) done.push(msg.call)
    }
    return done
  }
}
