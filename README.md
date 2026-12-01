# Unwritten

A game-based practice app that teaches interns and entry-level hires the unwritten rules of workplace communication. The build spec is [CLAUDE.md](CLAUDE.md), and the build log is [TRACE.md](TRACE.md).

## Run locally

Requires Node 21+ (Node 22 LTS recommended).

```bash
cp .env.example .env        # then fill in the values
npm run setup               # install, create the SQLite db, seed the demo learner
npm run dev                 # validates /content, then serves http://localhost:3000
```

## Useful scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Validates content, then starts the dev server |
| `npm test` | Runs the unit tests (test names include rule IDs) |
| `npm run validate:content` | Checks every JSON file in `/content` and exits 1 if anything is invalid |
| `npm run db:seed` | Creates or resets the demo learner (Alex) |
| `npm run typecheck` | Runs the TypeScript compiler without emitting |

In development, `/debug` lists recent events (the in-app trace). It is disabled in production.
