# Milestones

Keep the current scope and evidence here. Copy the entry below for each milestone. Mark a milestone verified only when its acceptance criteria have evidence.

## M01 · Pure Skeleton, Zero-Key Build & Health Pipe

**Status** — Verified  
**Owner** — Claude  
**Baseline** — `main` at `5e821e4`, branch `milestone-1-foundation`

### Objective

The app opens and reports its own health with no secret keys set.

### Scope

- Include a plain entry page, `GET /api/health`, a server-only key checker, four check commands and an automatic test.
- Defer sign-in, tables, AI, email, payments and visual polish to Milestones 2 to 10.
- Preserve every existing file, including `demo/demo#1_2/`, `UI Prototypes/` and `Uploads-Downloads/`.

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| Zero-key build | `npm ci && npm run typecheck && npm run lint && npm run build` with no keys | Passed | Exit code 0 |
| Health pipe and secret isolation | `npm run test:milestone-1` | Passed | 6 of 6 tests |
| Entry page and scope | Open at 375×812 and on a desktop. Compare the changed files with `main` | Passed | Browser test, no sideways scrolling, 48px button, nothing deleted |

### Review

- **Simulated or untested** — Phone size was tested in a desktop browser. Not tested on a real iPhone or in Safari.
- **Open issues** — None that block this milestone.
- **Decision** — Verified and merged by Nicolas, December 29, 2026, pull request #2.

---

## M02 · Authentication, Roles & Multi-Tenant Foundation

**Status** — Verified by Nicolas. Live sign-in still to be tested  
**Owner** — Claude  
**Baseline** — `main` at `52d61af`, branch `milestone-2-auth`

### Objective

People sign in with an email link and see only their own businesses.

### Scope

- Include sign-in, sign-out, a protected `/app` page, roles, and three tables with row security.
- Defer creating or joining a business to Milestone 3. The browser has no permission to do it yet.
- Preserve the Milestone 1 page, health check and test.

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| Zero-key build and no regression | `npm ci`, `typecheck`, `lint`, `build` and `test:milestone-1` with no keys | Passed | Exit code 0, 6 of 6 tests |
| Tables, rules and route protection | `npm run test:milestone-2`, and `tests/rls.sql` on an empty Postgres 16 | Passed | 14 of 14 tests, 23 of 23 rules |
| Live sign-in and scope | Sign in by email, open `/app`, sign out | Untested | Passed only against a pretend Supabase |

### Review

- **Simulated or untested** — Supabase was simulated in the automatic test. Not tested on a real iPhone or in Safari.
- **Open issues** — The migration must be run on the live Supabase project, and the site address must be allowed there.
- **Decision** — Verified and merged by Nicolas, December 29, 2026, pull request #3. The live database had no tables yet at that time.

---

## M03 · Core Domain Data Model & Primary Input Pipe

**Status** — Verified by Nicolas  
**Owner** — Claude  
**Baseline** — `main` at `1de6b97`, branch `milestone-3-domain-data`

### Objective

A signed-in person adds a business, its look and its facts, and nobody else can see them.

### Scope

- Include two new tables (`looks` and `facts`), two new columns on `organizations`, addresses to create, read and list, and plain pages for each.
- Defer answering customers, saved messages and reply counts to Milestone 4. Editing and deleting are not built yet either.
- Leave out file uploads, because the Master Blueprint doesn't ask for any.
- Preserve the Milestone 1 and 2 pages, tables, rules and tests.

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| Zero-key build and no regression | `npm ci`, `typecheck`, `lint`, `build`, `test:milestone-1` and `test:milestone-2` with no keys | Passed | Exit code 0, 6 of 6 and 14 of 14 tests |
| Tables, rules and guarded addresses | `npm run test:milestone-3`, and `tests/rls-milestone-3.sql` on an empty Postgres 16 | Passed | 23 of 23 tests, 25 of 25 rules |
| Live saving, separation and scope | Add a business while signed in, reload, then look for it from a second account | Passed in part | Nicolas signed in and saved a business on his iPhone, December 29, 2026. A second live account was not tried |

### Review

- **Simulated or untested** — Supabase was simulated in the automatic test. The database rules ran on a real Postgres, but not on Supabase. Not tested on a real iPhone or in Safari.
- **Open issues** — Migrations 0001 and 0002 must be run, in that order, on the live Supabase project.
- **Decision** — Verified and merged by Nicolas, December 29, 2026, pull request #4.

---

## M04 · Core Engine & Business Workflow Pipe

**Status** — Verified by Nicolas  
**Owner** — Claude  
**Baseline** — `main` at `7c567d4`, branch `milestone-4-core-engine`

### Objective

She answers from facts the owner approved, and says so when she doesn't know.

### Scope

- Include `POST /api/agent`, approving and editing facts, and a box to try her.
- Defer saved messages and the website widget to Milestone 5, and Claude's answers to Milestone 6.
- The contract mentions `messages` and `usage` tables. They don't exist yet and nothing here needs them, so they were not added.
- Preserve the Milestone 1 to 3 pages, tables, rules and tests.

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| Zero-key build and no regression | `npm ci`, `typecheck`, `lint`, `build` and the Milestone 1 to 3 tests with no keys | Passed | Exit code 0, 25 of 25 tests |
| Her rules and privacy | `npm run test:milestone-4`, and `tests/rls-milestone-4.sql` on an empty Postgres 16 | Passed | 37 of 37 tests, 19 of 19 rules |
| Live on an iPhone | Approve a fact, ask a known and an unknown question, reload | Passed | Nicolas tested it on his iPhone, December 29, 2026 |

### Review

- **Simulated or untested** — Supabase was simulated in the automatic test. Not tested on a real iPhone or in Safari.
- **Known limits** — She matches words and understands little else, so she sometimes says she doesn't know when a fact is there. Except for emergencies and "are you a person?", she only understands English. Emergencies are found by a list of phrases, which can't cover everything.
- **Open issues** — None. Migration 0003 ran on the live project after the merge, so the business page failed for a few minutes. Since then, migrations run first.
- **Decision** — Verified and merged by Nicolas, December 29, 2026, pull requests #7 and #8.

---

## M05 · Complete End-to-End Bare Skeleton Loop (Mock Adapters)

**Status** — Built. Live check still to be done  
**Owner** — Claude  
**Baseline** — `main` at `ac42a5c`, branch `milestone-5-skeleton-loop`

### Objective

A visitor asks something she doesn't know and leaves a message. The owner replies privately, teaches her separately, and the next visitor gets the answer.

### Scope

- Include the `messages` table, `POST /api/message`, the widget `boreallis.js` with a test page, the Messages page, and adapters for AI and email.
- Defer real AI and real email to Milestone 6, and the `usage` table and limits to Milestone 8.
- The widget works only on our own site for now. Other websites need a list of allowed addresses first.
- Preserve the Milestone 1 to 4 pages, tables, rules and tests.

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| Plain JavaScript, zero keys, no regression | `npm ci`, `typecheck`, `lint`, `build` and the Milestone 1 to 4 tests with no keys | Passed | Exit code 0, 37 of 37 tests |
| Migration and full loop | `npm run test:milestone-5`, and `tests/rls-milestone-5.sql` on an empty Postgres 16 | Passed | 49 of 49 tests, 29 of 29 rules |
| Live on an iPhone | The whole loop at `/widget-test.html?business=…` and in Messages | Untested | Passed only against a pretend Supabase |

### Review

- **Simulated or untested** — No real email goes out, and the pages say so. Supabase was simulated in the automatic test. Not tested on a real iPhone or in Safari.
- **Known limits** — `/api/message` is public with no limit yet, so someone could fill the inbox with junk. Each message can have one reply.
- **Open issues** — Migration 0004 must run on the live Supabase project **before** this is merged.
- **Decision** — Waiting for Nicolas.

---

## M06 · Live External Integrations

**Status** — Implemented and offline tested; live acceptance pending
**Owner** — Aurora / Codex
**Baseline** — `main` at `df7fda9`, branch `milestone-6-live-integrations`

### Objective

Claude selects approved business facts, and Resend accepts real owner notifications and private replies. Teach her remains separate.

### Scope

- Native fetch, server-only credentials, no packages, no TypeScript and no new tables or migrations.
- Deterministic emergency and AI identity guards; model output can select only existing approved fact IDs. Uncertain or invalid responses hand off.
- Real notification status changes to sent only after provider acceptance with an ID; historical mock statuses are not delivery proof. Private reply failures retain an unsent draft.
- Keep verification limited to the owner's controlled iPhone test. Public abuse protection, usage ceilings, billing and visual polish remain later milestones.

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| Zero-key build and regressions | `npm ci`, `typecheck`, `lint`, `build`, `test:milestone-5` | Passed | See M6 verification transcript |
| AI and email adapter contracts | `npm run test:milestone-6` | Passed offline | 62 of 62 tests, including earlier milestones and closing-range regression; provider HTTP mocked |
| Live iPhone Safari loop | One approved answer, unknown message, real owner email, private reply and separate Teach her | Pending | Nick to configure and test; no live provider request was made |

### Review

- **Simulated or untested** — Provider and Supabase calls in M6 tests are stubs; real API model access, sender verification, delivery, and Safari on M6 are untested. Nick separately reported Phase 1 verified and showed the M5 widget answering hours on an iPhone.
- **Open issues** — No quota/rate controls for the public widget yet; configure provider cost limits and restrict access before enabling live keys. No production change, paid call, or merge by this branch.
- **Decision** — Await Nick's review and live acceptance. See `docs/M6-VERIFICATION.md`.

## M07 · Widget suite and browser-gated voice

**Status** — Implemented; offline verification and database-first review; live acceptance pending
**Baseline** — `main` at `441c6f1`, branch `milestone-7-widget-voice`

- Five original vector characters and four Shadow DOM layouts, visible AI assistant label on both launcher and panel.
- Authenticated owner/admin picker, instant non-network preview, saved settings read by GET /api/look; voice disabled by default.
- Browser feature detection, user-gesture speech recognition and speech synthesis, review transcribed text before the existing Ask flow. Typing and readable responses always remain.
- Migration `0005_widget_look_voice.sql` is REQUIRED before merge. Run the read-only `docs/M7-DB-VERIFY.sql` afterward; all seven check columns should be true. No changes to M6 provider adapters.
- Offline acceptance: `npm run test:milestone-7`; device acceptance: test all looks, persistence, denial/unsupported speech, keyboard, known and unknown live flows. See `docs/M7-VERIFICATION.md`.
- M8–10 remain out of scope. M6 live provider verification is not independently established by the M7 offline checks.

---

Copy this blank entry for the next milestone.

## M00 · [Milestone name]

**Status** — Planned  
**Owner** — [Name]  
**Baseline** — [Branch and revision]

### Objective

[Describe one user-visible result.]

### Scope

- Include [specific changes].
- Defer [work for later milestones].
- Preserve [existing behavior].

### Acceptance and evidence

| Acceptance criterion | Check | Result | Evidence |
| --- | --- | --- | --- |
| [Expected user flow] | [How to reproduce] | Untested | — |
| [Failure or edge case] | [How to reproduce] | Untested | — |
| [Existing behavior] | [Regression check] | Untested | — |

### Review

- **Simulated or untested** — [List dependencies and environments.]
- **Open issues** — [Impact and next action.]
- **Decision** — [Reviewer, date, and outcome.]

## M08 · Five-business beta and monthly replies

**Status** — Awaiting the live database gate and Nick’s iPhone verification. Keep the PR in Draft.

### Before merge

1. Run `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:milestone-8` without keys. The suite includes M1–7, mocked provider calls, both admin routes, usage and visitor handoff.
2. Optional locally with PostgreSQL tools on PATH, run `node tests/usage-race.mjs`. This creates a disposable database. Never run a file from `tests/` in Supabase.
3. In the Boreallis Supabase SQL Editor, run [0006_usage.sql](../supabase/migrations/0006_usage.sql) once. In a separate query, run [M8-DB-VERIFY.sql](M8-DB-VERIFY.sql). All seven columns must be true. Stop and keep the draft if a check fails.
4. Check the existing `ADMIN_EMAIL` in Vercel for the intended sign-in. No new variable names. Keep credentials and email addresses out of the repository. Only Nick merges after the database checks pass.

### After the merge deploys

1. In iPhone Safari, open `/app`. A signed-out request to `/app/control-room` or `/api/control-room` returns 401. A different signed-in owner gets 403 and sees only their own read-only usage in My Boreallis.
2. As Nick, check the business names, approved fact and message totals, and beta spots. On a test business, note the current settings. Set the cap to one more than the count and reload. Use 1 for a fresh business.
3. Ask a question with an approved answer. Refresh both meters and confirm each increased once. Ask again and check that the AI label stays visible and the message form opens. Decline and try a simulated emergency question. Expect immediate emergency guidance.
4. Ask another ordinary question and submit one controlled message. Check the owner inbox and Resend delivery for that specific message. A saved message or a successful API response alone does not prove delivery.
5. Restore the original settings. Check that manual message-only mode works independently of enrollment. Keep the real reply count. No resetting, deleting or editing previous facts or messages.

If deployment fails, restore the prior application build. It will not enforce M8 limits. Keep the new tables and all customer records intact. No billing, launch or M9 work is included.
