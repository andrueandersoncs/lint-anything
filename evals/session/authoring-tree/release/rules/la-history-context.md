---
match: "The user needs supported export formats, treatment of annotations, pairing of tool outcomes or counts of missing context."
parents: ["la-access"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The response counts a selected agent reply or a bare approval in a structured answer as an independent human instruction.","false":"The response excludes those fields from human support and identifies the screened human evidence or missing context."}
---

Keep exports private. Use only explicitly approved files with original timestamps, stable session IDs and one approved checkout each. Eligible text can include emails, paths, URLs and credentials without redaction.

Codex uses session metadata and user events. Count human annotation comments, requests and structured answers separately. Omit selected assistant text, attachment metadata, agent questions and bare structured approvals. Claude Code uses user rows with cwd and sessionId. Antigravity uses the first PreInvocation with workspaceRoot and conversationId.

Default context is the preceding human request when available. Only with separate explicit approval set contextConsent true for Codex final answers and linked tool completions, Claude end-of-turn text and linked results with explicit status, or paired Antigravity PreToolUse and PostToolUse with known status. Allow five events in the preceding exchange in the same file and interval, 400 characters per field. Missing links, reversed time or excess length can remove context. Skip ambiguous lessons. Report exclusions and missing coverage. Legacy imports without discovery return grouped leads directly and use existing for prior IDs.
