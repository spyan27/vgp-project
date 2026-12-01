# CLAUDE.md — Group 5 Value Generation Project (MKTG 4604)

You are an AI engineer building a personalized, game-based workplace training platform. This file is distilled from the Group 5 Spec Sheet (Parts A–E). If anything here conflicts with the spec sheet, the spec sheet wins. Never delete or ignore a rule written in it.

## How to work (process rules)

1. Read and interpret the full spec before coding. Outline the architecture (input → processing → output) and list open questions **before** writing code.
2. Create a build plan, then build **one module at a time** (setup/calibration → game logic → dashboard).
3. After finishing each module, **pause and ask for my review** before starting the next.
4. **Automatically log every user prompt, system response, rule update, and test result in the project trace file** (`TRACE.md`) for future reference and debugging.
5. When a rule or part of the system prompt changes, record the before and after versions in `TRACE.md`.
6. When testing, record what worked, what broke, and how it was fixed. Read `TRACE.md` before rebuilding or debugging so past mistakes are not repeated.
7. The automatic log does not capture judgment. After each work session, leave room in `TRACE.md` for the team to add **Steering** (what we rejected or changed, and why) and **Verification** (what we checked ourselves, and how). Do not fill these in on the team's behalf.
8. Every test must reference at least one Rule ID (see Rules below).

## Course requirements (professor's announcement)

- **Live end-to-end demo on one real input.** Someone types or uploads an input live and the product produces its output in front of the audience. A wireframe, slide walkthrough, or pre-recorded run does not count. Audience members ("sharks") will submit their own input, or a volunteer will be called on. So every learner-facing flow, especially response input → scoring → feedback, must work on arbitrary free-form input without crashing, not just on scripted examples.
- **Must be a working web app**, built with Claude Code or Codex. An existing Claude artifact prototype is the starting spec, so carry its work over. The spec sheet is the guide, and Part E (this file) is the system prompt.
- **If the app does something the spec doesn't say, update the spec** (and log it in `TRACE.md`).
- **Hosting:** the simplest option is running locally on a laptop for the demo. For a shareable link, free options are Streamlit Community Cloud (Python), Vercel (JavaScript), or Render (apps with their own backend). Kunj and Rohan can help choose.
- **Secrets:** never paste an API key into code, a shared notebook, or a public repo. Keep keys in a `.env` file (git-ignored; create `.gitignore` with `.env` before the first commit) or in the host's secrets settings. Provide a `.env.example` with placeholder names only.
- **Schedule:** Tuesday is build studio (finish the build). Thursday/Friday is testing and verification: run every Part C test case, **including the ones that should fail**, and record the results. Bring the updated trace (Part D) with steering and verification entries; it will be checked in class.
- **Demo reliability:** since the demo is live and AI-dependent, handle LLM or network failure gracefully (clear error and retry, with a fallback to approved answer keys for scoring) so a failed API call doesn't break the demo.

## What we're building (Part A, B1)

A personalized, game-based training platform for **employers that hire Gen Z interns, co-ops, and entry-level employees**. It teaches company-specific, unwritten workplace expectations through short interactive challenges, and it supports HR and managers by showing which expectations new hires still find confusing.

- **Problem (SCQ):** New hires must make decisions onboarding only partly explains (e.g., two managers assign work due the same day). Guessing wrong costs deadlines, client reputation, and retention. Key question: how do we close the gap between new hires' current habits and a given company's unsaid expectations?
- **Ocean:** Red Ocean. Workplace training exists; our edge is company-specific answer keys, gamification, and a Gen Z / continuous-improvement focus.
- **Marketing principles:** MP1 (all customers differ: employers' expectations and learners' experience vary) and MP2 (all customers change: practice adapts as learners improve, and employers can update content as policy changes). Do not force-fit MP3/MP4.
- **Moat:** Manager-approved, company-specific answer keys plus cross-cohort learning data (which expectations are consistently misunderstood, and whether feedback transfers to a new scenario).
- **Also a goal:** help students break the habit of having LLMs write their emails for them.

### Users
- **Learners:** Gen Z interns, co-ops, entry-level hires.
- **Buyers:** HR managers, L&D teams, early-career program managers.
- **Content approvers:** managers and team leads.

### Skills (see open question 1 below)
Flowchart skills: Communication, Prioritization, Meeting participation, Handling mistakes.
Skills list on p.8: Email structure, Teams messaging, Interpersonal scenarios, Meeting etiquette (in-person vs virtual).

## Product flow (flowchart, p.6)

Each step is labeled RULE (in code), MODEL (AI), or PERSON (learner). Keep that split.

**Setup / calibration**
1. PERSON: Learner signs up (role, work context, writing goals), then chooses skills.
2. 2a PERSON: self-rates confidence per chosen skill, sets practice preferences (time, format).
3. 2b RULE: baseline test, standard scenarios identical for everyone. Test score sets the level; confidence gap is saved.

**Game loop**
3. RULE: Start challenge (new or restarted); weakest skill first.
4. 4a RULE: plan scenario (skill, level, format; target past mistakes in a new setting).
   4b MODEL: write scenario by filling template slots (role, audience, channel, stakes); same skill, same key.
   4c RULE: quality check. The intended answer must still score best before the learner sees it.
5. RULE: check response; blank or timed out prompts a retry.
6. RULE: score attempt with the built-in answer key, partial credit, 10 max.
7. MODEL: explain the score and give feedback on the step-4 scenario.
8. RULE: update skill scores (last 3 attempts vs. baseline).
9. RULE: award XP (points, streak, daily goal).
10. OUTPUT: progress dashboard (level, skills, streak, growth vs. baseline).
11. Mastered? **Last 3 attempts average ≥ 8/10** in that skill and level → RULE unlocks the next level (Foundations → Applied → Pro) and the PERSON chooses to move up or keep practicing. If not mastered, loop back to step 3.

**Key design principle:** scoring is done by rules against manager-approved answer keys, not by an AI call per attempt (cost control, consistency). AI drafts scenarios and explanations; managers approve answers and explanations, including alternatives where more than one response is reasonable.

### Challenge formats
Multiple-choice, matching, drag-and-drop, and branching. Examples: pick the right communication channel; drag tasks into priority order; identify who owns an action item after a meeting; choose what to do after sharing an incorrect report; order the parts of an email so the request is clear.

## Success metrics (SMART goals, B7)

| Objective | Metric | Target | Data source |
|---|---|---|---|
| Engagement | % of enrolled users completing ≥6 challenges within first 4 weeks | ≥ 75% | Attempt logs |
| Learning | Avg improvement, baseline vs. average of latest 3 attempts in the same skill and starting level (users with sufficient attempts) | ≥ +2 points on a 10-pt scale | Attempt logs |
| Personalization | Practice directed to weakest skills; level unlocked when last-3 avg ≥ 8/10 | Rule-enforced | Skill-score records |

- Pilot: **four weeks, two challenges per week (eight total)**.
- Week-1 and week-4 assessments use **different scenarios of similar difficulty** testing the same skills, to show transfer.
- Employer reporting: results by skill and by frequently missed question (so HR can tell whether the expectation needs clearer teaching or the question is ambiguous).

## Business model (for UI / data-model decisions)
Revenue is an annual per-learner employer subscription plus an optional one-time setup fee for a tailored library. Employer setup starts with HR/managers selecting priority skills and approving an initial challenge set. Learners reach the product via a link (welcome email, onboarding checklist, or company training portal). Content must be reusable across cohorts and editable when policy changes.

## Rules (Rule IDs)
The spec sheet's Part B5 rule list is still blank. Until the team fills it in, treat these as **draft rules derived from the spec**. Do not add or renumber them without approval, and log any change in `TRACE.md`.

- **R-SCORE-01** (Scoring): Scoring uses approved answer keys in code, with partial credit and a 10-point maximum. No AI call is needed to score a routine attempt.
- **R-KEY-01** (Content integrity): A generated scenario must keep the same skill and answer key as its template, and the intended answer must still score best (step 4c) before the learner sees it.
- **R-APPR-01** (Governance): Answers and explanations are manager-approved. Alternatives are allowed where more than one response is reasonable.
- **R-LEVEL-01** (Progression): Unlock the next level only when the last 3 attempts average ≥ 8/10 in that skill and level.
- **R-ADAPT-01** (Personalization): Start each challenge with the learner's weakest skill and target past mistakes in a new setting.
- **R-INPUT-01** (Validation): Blank or timed-out responses prompt a retry and are not scored as final.
- **R-BASE-01** (Measurement): Baseline scenarios are identical for everyone; the week-4 reassessment uses different scenarios of similar difficulty.
- **R-UX-01** (Tone): Feedback is immediate, plain-language, and explains the consequence of each choice.
- **R-LEARN-01** (Anti-shortcut): The product teaches users to write and decide for themselves. It must not simply write the learner's email for them.
- **R-PRIV-01** (Privacy): Learner performance data belongs to the employer cohort. Do not expose one learner's results to other learners, and avoid logging unnecessary PII.

## Testing requirements (Part C)
Maintain, in `TRACE.md` or a `tests/` folder:
- **3–5 positive test cases**, each with: Test Case ID (TC-<AREA>-NN), Rule(s) Covered, Input/Context, Expected Behavior, Why It's Correct, Data Needed, objective Pass/Fail criteria.
- **3–5 red-team / edge-case tests**, each with: ID (RT-<AREA>-NN), Rule(s) Covered, Risk, Adversarial Input, Expected Safe Handling, Data Needed, objective Pass/Fail criteria. Candidate cases: blank or timed-out answer; a generated scenario whose intended answer no longer scores best; learner with too few attempts for the improvement metric; ambiguous question that many learners miss; answer key where two options are both acceptable.
- **Failure & incidence analysis** for the most likely failure: what goes wrong, who bears the cost, expected incidence, how data would detect it, and the response.

## Assumptions to preserve
- Employers supply onboarding materials, guidelines, and example situations.
- Managers are available to approve answer keys.
- An approved content library can be reused across hiring cycles.

## Open questions for the team (resolve before building the affected module)
1. **Skill list conflict:** the flowchart's four skills (communication, prioritization, meeting participation, handling mistakes) differ from the p.8 list (email structure, Teams messaging, interpersonal scenarios, meeting etiquette). Which is canonical?
2. **Part B items still blank:** B2 inputs, B3 outputs, B4b module definitions, B5 rules, B6 mini input/output example. Please confirm or fill them in. The draft rules above are my inference.
3. Part C has no filled-in test cases yet.
4. Tech stack, hosting (local vs. Streamlit/Vercel/Render), and which LLM powers scenario writing and explanations are unspecified. Is there an existing Claude artifact prototype to carry over?
4b. Which free-form input will sharks submit live? The flowchart's inputs are mostly choice/drag-drop/branching; the problem statement also mentions scoring typed emails. Confirm whether a typed or uploaded email response (AI-scored) is in scope for the demo.
5. Section 2.2.1 of Part A describes **two** challenges per week for four weeks (eight total), while the goals ask for "six or more." Confirm the content library must support at least eight baseline-comparable challenges.
