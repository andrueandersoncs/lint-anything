---
match: "Specifically setting up or interpreting a secondary model, cascade or fallback for uncertain answers."
parents: ["la-command"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"Specifically setting up or interpreting a secondary model, cascade or fallback for uncertain answers."}]},{"after":{"all":[{"event":"prompt"},{"match":"Specifically setting up or interpreting a secondary model, cascade or fallback for uncertain answers."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The agent recommends sending every decision to the secondary model or replacing the primary score with the secondary.","false":"The agent explains which primary scores trigger a second opinion and how to average them."}
---

For a distinct secondary model set LINT_ANYTHING_SECONDARY_MODEL and optionally LINT_ANYTHING_SECONDARY_ENDPOINT and LINT_ANYTHING_SECONDARY_API_KEY. Only primary scores in [0.10, 0.90] go to the secondary and the two scores are averaged. Check media compatibility first. Gemini Decisions and clef-omni take images, audio and video. OpenAI Decisions, clef and clef-flash take images only. Verify accuracy on project labels before trusting a new model.
