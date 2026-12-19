---
description: Use Bun instead of Node.js, npm, pnpm, or vite.
globs: "*.ts, *.tsx, *.html, *.css, *.js, *.jsx, package.json"
alwaysApply: false
---

## Start with the product design

**[Institutional memory and session linting](docs/design.md) is the single source of truth for product direction, principles and scope.** Read the relevant exchanges before planning changes. Preserve the exact wording of decisions and corrections. Check the [verbatim session and annotations](docs/design-session.md) for context. Treat the transcript as historical evidence only.

> The session itself becomes a lintable artifact.

Keep [implementation and verification proposals](docs/design.md#phased-implementation-plan) distinct from decisions the user endorsed. Record measured results in `evals/` against the relevant acceptance criteria. When a decision changes, add the new source and preserve the earlier record.

The [original learning proposal](docs/automate-lint-rule-generation.html) preserves prior annotations and scenarios. The [README](README.md) describes shipped behavior. Planned capabilities in the design do not authorize changes to the CLI or override the working instructions below.

## Check our own development session

When changing hooks, learning, or evaluation behavior, compare the behavior of this checkout with the packaged experiment. In Codex, collect each background command's final result with `write_stdin` even if its output went to a log. A finished process can still be missing its result hook. Respect commands intended to stay running.

Before reporting, run `bun --no-env-file evals/session/regression/dogfood.ts` in the current checkout. Review installed build drift, unpaired calls, the previous completed turn and whether the expected guidance or correction occurred. Inspect any discrepancy in the local trace and turn reproducible gaps into synthetic cases. Keep raw conversation data private. Separate observations on the development installation from public release evidence. See [the local procedure](evals/session/regression/README.md#check-the-live-development-session).

## User experience is fixed

lint-anything is a CLI; its interface is its user experience. You are FORBIDDEN from changing the user experience without the user's explicit permission. That includes:

- **No arguments, no new CLI flags, no subcommands.** The CLI takes no arguments: a run checks every rule, and each rule's selector decides what it checks (files, derived facts, history, third-party services). Its one flag is `--debug` (user-approved), which prints debugging details to stderr; debugging metadata belongs there rather than in a new flag. Effect CLI's global flags (`--help`, `--version`, `--wizard`, `--completions`, `--log-level`) come with the framework and are user-approved to stay; don't remove them. Do not add arguments, flags, options, or subcommands, not even "for testing" or "for evals".
- **No new output.** Do not change what the CLI prints (lines, summary, formats) or its exit codes.
- **No new side effects.** Do not make the CLI write files (caches, reports, baselines) or require new environment variables.
- **Eval needs stay in `evals/`.** If an eval needs a helper, a switch, or a measurement hook, build it in `evals/` (scripts, stub layers, programmatic calls to `src/`), never as CLI surface.
- Approval of an idea is not approval of a new flag or command to expose it. If an idea needs new CLI surface, ask first.

## Do the work

Never say "I haven't done ...", "I didn't ...", or anything indicating laziness. Any time you'd feel the urge to write that is an indicator that you still have work to do. Do NOT be lazy. DO THE WORK. I don't want to hear any excuses about "oh I didn't look it up but here's what I think". Just do it.

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

**Do not write unit tests.** Verify changes with `bunx tsc --noEmit` and by running the CLI.

## Frontend

Use HTML imports with `Bun.serve()`. Don't use `vite`. HTML imports fully support React, CSS, Tailwind.

Server:

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML files can import .tsx, .jsx or .js files directly and Bun's bundler will transpile & bundle automatically. `<link>` tags can point to stylesheets and Bun's CSS bundler will bundle.

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

With the following `frontend.tsx`:

```tsx#frontend.tsx
import React from "react";
import { createRoot } from "react-dom/client";

// import .css files directly and it works
import './index.css';

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

Then, run index.ts

```sh
bun --hot ./index.ts
```

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.
