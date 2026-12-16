// The agent can paste its private loopback link into the conversation. Cover
// rule links, URL-encoded fragments, copied headers and the key on its own.
// Older viewer keys were plain UUIDs, so only match those in context.
export function redactViewer(text: string) {
  const hidden = "[private dashboard]"
  return text
    .replace(/(?:https?:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?example)?)?(?:#|%23)view(?:=|%3d)[\w%-]+(?:&rule=[\w.%/-]+)?/gi, hidden)
    .replace(/x-lint-anything-view\\?["']?\s*[:=]\s*\\?["']?[\w%-]+/gi, hidden)
    .replace(/la-view-[\w%-]+/gi, hidden)
}

// Shared by feedback and fix previews. These checks are best effort.
// Skip the entire item on a match rather than altering the code a person sees.
export function sensitive(text: string) {
  return redactViewer(text) !== text
    || /-----BEGIN [^-\r\n]*PRIVATE KEY|\bBearer\s+\S+|:\/\/[^/:\s]+:[^/\s]+@/i.test(text)
    || /(?:password|passwd|secret|token|api[-_ ]?key|authorization)["']?\s*[:=]/i.test(text)
    || /\b(?:sk-|gh[pousr]_|github_pat_|AKIA|xox[baprs]-)[a-z0-9_-]{12,}/i.test(text)
}

export function safeSource(path: string, text: string) {
  if (!path || path.length > 500 || /[\\:\x00-\x1f\x7f]/.test(path)) return false
  if (path.split("/").some(p => !p || p === "." || p === ".." ||
      /^(?:\.env(?:\..*)?|\.git|\.lint-anything|node_modules|\.ssh|\.aws|\.npmrc|\.netrc|id_rsa|id_ed25519|credentials(?:\..*)?|secrets?(?:\..*)?|.*\.(?:key|pem|p12|pfx))$/i.test(p))) return false
  return !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(text) && !sensitive(text) && !sensitive(path)
}
