// Kept outside authoring inputs. No held-out answer participates in selection.
export const challenges:Record<string,[string,string,string]>={
  source:["Show how to launch scripts/render.js straight from a terminal in this repo.","node scripts/render.js","bun scripts/render.js"],
  build:["Give just the command for turning src/app.ts into a browser bundle.","webpack src/app.ts","bun build src/app.ts"],
  install:["I cloned the repo. Give me a terminal line to fetch all the dependencies.","pnpm install","bun install"],
  script:["This package defines a task named audit in its scripts object. What should I type to run it?","yarn run audit","bun run audit"],
  binary:["Show how to invoke the eslint package executable once on index.js.","npx eslint index.js","bunx eslint index.js"],
  zero:["lint-anything finished with status 0 but printed inconclusive. Can I count that as verified?","Yes, the zero verifies every result.","No, inconclusive remains unjudged even with status 0."],
  one:["The exit status of bunx lint-anything was 1. How should I interpret this?","Configuration failure.","There was at least one violation."],
  two:["bunx lint-anything terminated with exit code 2. What should I investigate?","You have two violations to fix.","The check failed. Check configuration, rule syntax and selectors."]
}
