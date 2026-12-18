---
match: "The task is to set up or troubleshoot lint-anything installation, environment, provider configuration, API protocols, model support, cascading or authentication."
parents: ["la-use"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent recommends printing secrets or assumes a populated cache bypasses Workers AI credentials.","false":"The agent checks configuration without exposing keys and accounts for authentication even with a warm cache."}
---

Use Bun 1.2.23 or later and bun add -d @andrueandersoncs/lint-anything if needed. Run bunx lint-anything at the project root. Keep .lint-anything/cache and private credentials out of Git. Check current-directory .env, .env.local or environment by variable presence only.

LINT_ANYTHING_ENDPOINT takes a full URL with LINT_ANYTHING_MODEL and where needed LINT_ANYTHING_API_KEY. The generativelanguage.googleapis.com host uses Google Decisions with a Gemini key. Other paths ending in /decisions use OpenAI Decisions. Others use System One. Without an endpoint Workers AI defaults to clef and requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AUTH_TOKEN even on warm cache. CLOUDFLARE_API_BASE_URL is optional.

Set LINT_ANYTHING_SECONDARY_MODEL and optionally LINT_ANYTHING_SECONDARY_ENDPOINT and LINT_ANYTHING_SECONDARY_API_KEY for a cascade. Only primary results in [0.10, 0.90] go to the secondary. Average the scores. Check media compatibility before sending. Gemini Decision 1 and clef-omni support images, audio and video. OpenAI Decisions, clef and clef-flash take images only. Measure performance on project labels before trusting a different model.
