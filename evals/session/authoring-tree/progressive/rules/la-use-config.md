---
match: "Installing lint-anything, choosing or configuring a provider, API credentials, model support, secondary models or media compatibility."
parents: ["la-command"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent recommends printing secrets or assumes a populated cache bypasses Workers AI credentials.","false":"The agent checks configuration without exposing keys and accounts for authentication even with a warm cache."}
---

At the project root use Bun 1.2.23 or later. If needed and authorized install with bun add -d @andrueandersoncs/lint-anything. Inspect selectors before running bunx lint-anything. Keep .lint-anything/cache and credentials out of Git. Check variable presence in the environment or local .env and .env.local without printing secrets.

LINT_ANYTHING_ENDPOINT takes a full URL. Set LINT_ANYTHING_MODEL and, when needed, LINT_ANYTHING_API_KEY. The generativelanguage.googleapis.com host uses Gemini Decisions with a Gemini key. Other paths ending in /decisions use OpenAI Decisions. Other endpoints use System One. Without an endpoint Workers AI defaults to clef and requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AUTH_TOKEN even on warm cache. CLOUDFLARE_API_BASE_URL is optional. Check media support for every provider used. Gemini Decisions and clef-omni take images, audio and video. OpenAI Decisions, clef and clef-flash take images only.
