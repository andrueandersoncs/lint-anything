---
parents: [la-history]
match: The user asks which historical fields are usable, how a specific agent export is screened, or why prior context or historical evidence was excluded. Include assessing a legacy import.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The response counts a selected agent reply or a bare approval in a structured answer as an independent human instruction.
  false: The response excludes those fields from human support and identifies the screened human evidence or missing context.
---
Read only explicitly approved history. Preserve original timestamps, stable session IDs and a single approved checkout per file. Keep exports private. The helper screens out emails and local paths. Codex uses session metadata and user events. Separate human annotation comments, requests and structured answers. Omit selected replies, attachment metadata, agent questions and bare structured approvals. Claude Code uses user rows with cwd and sessionId. Antigravity uses the first PreInvocation with workspaceRoot and conversationId.

The default prior context is the preceding human request when available. Separate explicit contextConsent allows Codex final answers and tools with matching completions, Claude end-of-turn text and tool results with explicit status, or paired Antigravity PreToolUse and PostToolUse with known status. Each preceding exchange must fit five events in the same file and interval, 400 characters per text field. Missing links, reversed time or excess length can remove context.

Skip ambiguous lessons. Report withPrior and withActions against assessed, exclusions and unavailable files. Never count excluded material as checked. A legacy import without discovery returns grouped leads directly and uses existing for prior IDs. Keep tokens and excerpts private.
