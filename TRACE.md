# Project Trace (Part D — "memory file")

Read this before rebuilding or debugging. Log every user prompt, system response, rule update, and test result here.

## Latest system prompt
See [CLAUDE.md](CLAUDE.md). When it changes, paste the before and after below under "Rule / prompt changes".

## Session log

### 2026-12-01 — Session 1
- **Prompt:** Examine the spec sheet PDF and incorporate its important instruction guidelines.
- **Response:** Wrote CLAUDE.md (process rules, product flow, metrics, draft rules R-*, testing requirements, open questions) and created this Trace file.
- **Steering (team to fill in):**
- **Verification (team to fill in):**

- **Prompt:** Add anything missing from the professor's announcement.
- **Response:** Added a "Course requirements" section to CLAUDE.md (live demo, web app, spec updates, hosting, API-key handling, Thu/Fri testing, trace check).
- **Steering (team to fill in):**
- **Verification (team to fill in):**

### 2026-12-01 — Session 2 · Confirmation step (PLAN.md §1, before Module 1)
- **Prompt:** "@PLAN.md Execute the following plan and host app locally for now"
- **Response:** Read PLAN.md, CLAUDE.md, TRACE.md and the spec sheet PDF. Did the §1 confirmation step: architecture (input → processing → output), the 11-module build order, and open questions. Wrote no app code, because PLAN.md §1.2 says to confirm before coding and wait for approval.
- **Files changed:** created `reference/` and copied `Group5_VGP_Spec_Sheet.docx.pdf` into it; this TRACE entry.
- **Blocker found:** `unwritten-prototype.html` isn't in the repo, `~/Downloads`, `~/Desktop` or `~/Documents`. PLAN.md §7 needs it to port the 13 templates, 4 baseline items and slot banks word for word.
- **Conflict found:** PLAN.md says to save it as `CLAUDE.md`, but the current `CLAUDE.md` is an older draft with a different rule set (R-KEY-01, R-APPR-01, R-LEVEL-01, R-ADAPT-01, R-INPUT-01, R-UX-01, R-LEARN-01 vs PLAN.md §8). Neither file has been replaced; waiting for the team's decision.
- **Assumptions proposed (not applied yet):** see the questions in the session reply. Recorded here once confirmed.
- **Tests:** none run (no code yet).

#### Steering

#### Verification

### 2026-12-01 — Session 3 · Module 1: Foundation
- **Prompt:** "@"Unwritten_ workplace skills prototype.html" here is the prototype html and go with your recomendation: My recommendation: make PLAN.md the new CLAUDE.md. Keep the old file's course requirements section (live demo, secrets, schedule) and save the rest as reference/CLAUDE-v1.md. I'd log the old and new rule text in TRACE.md. also include a button to skip setup if i want a assume an existing demo user"
- **Prompt (mid-session):** "can you manage my git commits in a organized fashioned once you are finished"
- **Response summary:** Swapped in the new CLAUDE.md, recorded the demo-learner addition in the spec (CLAUDE.md §14), and built Module 1: Next.js 15 + TypeScript + Tailwind 4 scaffold, Prisma/SQLite schema (§6), Zod content schemas and loader that refuse to start on invalid content (§7), ported content, 15 new draft items, event logger with PII redaction, dev-only `/debug` trace page, demo-learner seed, 25 unit tests. The app runs locally at http://localhost:3000. Work is on branch `build/module-1`, in grouped commits.
- **Files changed:**
  - Spec: `CLAUDE.md` (replaced), `reference/CLAUDE-v1.md` (old file archived in full), `reference/unwritten-prototype.html` (moved from repo root), `README.md`.
  - Config: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.mts`, `.gitignore`, `.env.example` (local `.env` created, git-ignored).
  - Content: `content/VERSION`, `content/slots.json`, `content/baseline.json`, `content/assessment.json`, `content/templates/*.json` (24).
  - Code: `lib/content/schema.ts`, `lib/content/load.ts`, `lib/events.ts`, `lib/db.ts`, `lib/json.ts`, `lib/types.ts`, `lib/engine/baseline.ts`, `instrumentation.ts`, `instrumentation-node.ts`, `scripts/validate-content.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, `app/layout.tsx`, `app/page.tsx` (placeholder), `app/globals.css`, `app/debug/page.tsx`.
  - Tests: `tests/unit/content.test.ts`, `tests/unit/events.test.ts`, `tests/unit/baseline.test.ts`, `tests/helpers/*`.
- **Content:**
  - 13 templates, 4 baseline items and the slot banks were extracted from the prototype by script, not retyped. A parity test re-reads the prototype and checks them field by field.
  - 11 new templates (C5, C6, P4, P5, P6, M4, M5, M6, X4, X5, X6) and 4 assessment items (A-comm, A-prio, A-meet, A-mist) were drafted by a sub-agent. All are `"status": "draft"`, every unit now has 2 templates, and the team must review them. `content/VERSION` = 1 (first release of the content set).

#### Rule / prompt change: CLAUDE.md replaced (approved by the team in this session's prompt)
- **Before** (old CLAUDE.md "Rules (Rule IDs)", copied in full; the whole file is in `reference/CLAUDE-v1.md`):
  - R-SCORE-01 (Scoring): Scoring uses approved answer keys in code, with partial credit and a 10-point maximum. No AI call is needed to score a routine attempt.
  - R-KEY-01 (Content integrity): A generated scenario must keep the same skill and answer key as its template, and the intended answer must still score best (step 4c) before the learner sees it.
  - R-APPR-01 (Governance): Answers and explanations are manager-approved. Alternatives are allowed where more than one response is reasonable.
  - R-LEVEL-01 (Progression): Unlock the next level only when the last 3 attempts average ≥ 8/10 in that skill and level.
  - R-ADAPT-01 (Personalization): Start each challenge with the learner's weakest skill and target past mistakes in a new setting.
  - R-INPUT-01 (Validation): Blank or timed-out responses prompt a retry and are not scored as final.
  - R-BASE-01 (Measurement): Baseline scenarios are identical for everyone; the week-4 reassessment uses different scenarios of similar difficulty.
  - R-UX-01 (Tone): Feedback is immediate, plain-language, and explains the consequence of each choice.
  - R-LEARN-01 (Anti-shortcut): The product teaches users to write and decide for themselves. It must not simply write the learner's email for them.
  - R-PRIV-01 (Privacy): Learner performance data belongs to the employer cohort. Do not expose one learner's results to other learners, and avoid logging unnecessary PII.
- **After:** the 16 rules in CLAUDE.md §8 (R-BASE-01, R-ASMT-01, R-SEL-01, R-SEL-02, R-SEL-03, R-GEN-01, R-QC-01, R-RESP-01, R-SCORE-01, R-EXPL-01, R-MAST-01, R-LVL-01, R-XP-01, R-PRIV-01, R-PERF-01, R-A11Y-01), copied verbatim from PLAN.md §8. Rough mapping from old to new IDs:
  - R-KEY-01 → R-GEN-01 + R-QC-01
  - R-LEVEL-01 → R-MAST-01 + R-LVL-01
  - R-ADAPT-01 → R-SEL-01 + R-SEL-02
  - R-INPUT-01 → R-RESP-01
  - R-UX-01 → R-EXPL-01
  - R-BASE-01 → R-BASE-01 + R-ASMT-01
  - R-APPR-01: no direct equivalent. It is now a content process: answer keys are JSON reviewed in the repo, and only `approved` items are served.
  - R-LEARN-01: no direct equivalent. The app never writes text for the learner; there is no free-text answer.
  - Old R-PRIV-01 was narrower in the new spec. The redaction in the event logger keeps the old "avoid logging unnecessary PII" intent.
- **Kept from the old file:** the "Course requirements" section, now CLAUDE.md §13.
- **Added:** CLAUDE.md §14 "Spec additions". Text: "**Demo user (added 2026-12-01).** The sign-in screen has a "Skip setup: use the demo learner" button. It signs in as a seeded demo learner who has already finished setup and the baseline, so the live demo can go straight to the lesson path. The seed is `npm run db:seed`. The demo learner is a normal learner record: every rule in section 8 applies to it, and its events are logged like any other learner's." The button itself ships in Module 2 (sign-up); Module 1 ships the seed.

#### Assumptions (defaults from Session 2's questions; not contradicted by the team)
1. `SERVE_DRAFT_CONTENT=true` serves drafts in development only; production always serves approved items only (tested).
2. A learner takes the baseline only for the skills they chose.
3. `pilotStartDate` = sign-up date; a dev override for day 22 will come with Module 10.
4. One shared pilot access code in `.env` (`PILOT_ACCESS_CODE`).
5. Lesson path: 5 nodes per unit, then the trophy (Module 9).
6. Skills mastered at Pro stay in rotation, ranked last (Module 4).
7. Open: whether the live demo needs typed free-form input beyond writing goals (Session 2, question 7). Nothing built for it.
8. JSON columns stored as String and enum columns as String validated in TypeScript (SQLite portability).
9. Nunito is self-hosted via `@fontsource/nunito`, so the live demo works offline.
10. Tests for "only approved content is served" and "every unit has ≥ 2 templates" are tagged R-SEL-03, because they define the selection pool. There is no dedicated content-approval rule in §8. Proposal for the team: add R-CONT-01 "Only approved content is served to learners."

#### Test results
| ID / test | Rule | Result | Notes |
|---|---|---|---|
| shipped content passes every schema and answer-key check | R-QC-01, R-SCORE-01 | Pass | 24 templates, 4 baseline, 4 assessment |
| every unit has ≥ 2 templates | R-SEL-03 | Pass | |
| loader refuses invalid content; mismatched file name rejected | R-QC-01 | Pass | |
| mc unique 10 = best; branch unique 5 = best + `after`; order `correct` exact | R-SCORE-01 | Pass | |
| unknown slot rejected; standard items have no slots | R-QC-01, R-BASE-01 | Pass | |
| baseline one item per skill, identical for everyone | R-BASE-01 | Pass | |
| assessment never reuses baseline; loader rejects reuse | R-ASMT-01 | Pass | |
| drafts never served in production; only with dev flag | R-SEL-03 | Pass | |
| prototype parity: 13 templates, 4 baseline items, slot banks | R-SCORE-01, R-BASE-01, R-GEN-01 | Pass | |
| event payload redacts email, writing goals and notes | R-PRIV-01 | Pass | |
| events carry step, tag and rule ID; malformed values refused | R-SEL-01 | Pass | |
| baseline start level (8 → Applied) and confidence gap | R-BASE-01 | Pass | |
| Total | | **25 / 25 pass** | `npm test` |
| Manual: `npm run dev` → `/` shows content v1; `/debug` lists the demo learner's 4 seeded R-BASE-01 events | | Pass | |

**What broke and how it was fixed**
1. Vitest and `next build` failed with `ERR_REQUIRE_ESM` (magic-string). Tailwind 4.3 needs `require(esm)`, which Node 21.6 lacks. Fix: pinned `tailwindcss` / `@tailwindcss/postcss` to exactly 4.2.0, renamed the Vitest config to `.mts`, and told Vitest not to load PostCSS. Upgrading to Node 22 LTS would remove the need for the pin.
2. `next dev` failed with `UnhandledSchemeError: node:fs` because the edge bundle saw the content loader through `instrumentation.ts`. Fix: moved the Node-only startup check into `instrumentation-node.ts` and imported it only when `NEXT_RUNTIME === "nodejs"` (Next's documented pattern).

**Not yet covered (later modules):** TC-SEL-*, TC-SCORE-*, TC-MAST-01, TC-GEN-01, TC-XP-01, TC-FLOW-01, all RT-* tests. Playwright is not installed yet (first needed in Module 2).

#### Steering

#### Verification

### 2026-12-04 — Bug fix · Hydration mismatch console error

**Prompt:** "Console Error: A tree hydrated but some attributes of the server rendered HTML didn't match the client properties… make this fix and log in the trace markdown."

**Response summary:** Searched app/, components/ and lib/ for SSR/client divergence (`Date.now`, `Math.random`, `toLocale*`, `typeof window`, `localStorage`, `matchMedia`, invalid tag nesting). None renders differently on server and client: the timer state starts from the server's `secondsLeft`, and the timezone is set in `useEffect`. The most likely cause is a browser extension (password manager, Grammarly) adding attributes to `<html>`, `<body>` and autofill inputs before React hydrates. I could not reproduce it without the extension, so this is an inference from the code, not a confirmed diagnosis. Fix: `suppressHydrationWarning` on `<html>`, `<body>` and the form controls in the sign-up and sign-in forms. It silences only attribute mismatches one level deep, and it does not change any rule in section 8.

**Files changed:** `app/layout.tsx`, `components/forms/SignUpForm.tsx`, `components/forms/SignInForm.tsx`.

**Rules changed:** none.

**Tests:** none added; this is a warning suppression with no behavior change. Not yet re-run: `npm test` and the dev console.

**Assumptions:** the mismatch comes from an extension. If it still appears in a clean or incognito window, the real cause is elsewhere and needs the component name from the full error stack.

#### Steering

#### Verification

## Rule / prompt changes
| Date | Rule ID | Before | After | Reason |
|---|---|---|---|---|
| 2026-12-01 | all | Old CLAUDE.md rule list (10 draft rules) | PLAN.md §8 rule list (16 rules) | Team approved PLAN.md as the spec; see Session 3 |
| 2026-12-01 | (spec) | — | CLAUDE.md §14 demo learner | Team asked for a skip-setup demo user; see Session 3 |

## Test results
| Date | ID | Result | What broke | Fix |
|---|---|---|---|---|
