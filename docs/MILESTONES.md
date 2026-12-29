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

**Status** — Built. Live sign-in still to be tested  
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
- **Decision** — Waiting for Nicolas.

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
