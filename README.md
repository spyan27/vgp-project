# re:written

A game-based practice app that teaches interns and entry-level hires the unwritten rules of workplace communication. The build spec is [CLAUDE.md](CLAUDE.md), and the build log is [TRACE.md](TRACE.md).

## Run locally

Requires Node 20.11 or newer (Node 22 LTS recommended; there's an `.nvmrc`).

```bash
cp .env.example .env        # then fill in the values (see below)
npm run setup               # install, create the SQLite db, seed the two demo learners
npm run dev                 # validates /content, then serves http://localhost:3000
```

Sign-up and setup are retired for now. The welcome screen has two buttons, **Sign in as Daniel** (clear and concise, can sound too blunt) and **Sign in as Sofia** (warm and empathetic, can sound too informal). Each is a learner who has already finished setup and the quick test, with a short practice history at Applied. **Profile → Demo tools** can reset the learner you are signed in as, or jump to week four so the check-in opens. Set `SETUP_ENABLED=true` in `.env` to bring the sign-up screens back. The new Tone and Professional Language templates (C7, C8) are drafts, so run with `SERVE_DRAFT_CONTENT=true` in development.

### `.env`

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | SQLite file, `file:./dev.db` |
| `PILOT_ACCESS_CODE` | The shared code learners type at sign-up |
| `SESSION_SECRET` | Long random string that signs the session cookie |
| `ANTHROPIC_API_KEY` | Optional. Leave it blank and every AI step uses the deterministic fallback, so the app still works offline. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5` |
| `SERVE_DRAFT_CONTENT` | `true` in development serves draft templates too. Production never does. |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Validates content, then starts the dev server |
| `npm test` | Unit and service tests (Vitest, with a throwaway `prisma/test.db`). Test names include rule IDs. |
| `npm run test:e2e` | End-to-end and accessibility tests (Playwright on port 3100, with a throwaway `prisma/e2e.db`) |
| `npm run validate:content` | Checks every JSON file in `/content` and exits 1 if anything is invalid |
| `npm run db:seed` | Creates or resets both demo learners, Daniel and Sofia |
| `npm run metrics` | Team-only success metrics. Writes CSV files to `metrics-out/<date>/` and leaves out demo learners unless you add `-- --include-demo`. |
| `npm run typecheck` | Runs the TypeScript compiler without emitting |

In development, `/debug` lists recent events (the in-app trace). It is disabled in production.

## Where things live

| Path | Contents |
| --- | --- |
| `content/` | Templates, baseline and assessment items, slot banks, and `VERSION`. The team reviews these in the repo. |
| `prompts/` | The two AI instruction files (write scenario, explain score) |
| `lib/engine/` | Pure game logic: selection, slots, quality check, scoring, XP, mastery |
| `lib/ai/` | Anthropic client (server only), scenario writer, score explainer |
| `lib/services/` | Database-backed steps (setup, baseline, plan, game, attempt, home) |
| `app/` | Next.js pages and server actions |
| `tests/unit`, `tests/e2e` | Vitest and Playwright tests |
