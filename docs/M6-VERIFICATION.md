# Milestone 6 verification handoff

**Branch:** milestone-6-live-integrations
**Base:** df7fda90a948f8782e661b8958b2e644905bd089 (includes PR #10).
**Status:** offline adapter tests passed; live iPhone Safari acceptance pending.

## Configuration and release gate

No SQL migration: all six existing RLS tables and their grants remain intact. No production environment settings were edited. Existing `ANTHROPIC_API_KEY` and `RESEND_API_KEY` remain server-only. New names in `.env.example` are `ANTHROPIC_MODEL` (optional, defaults to pinned Haiku 4.5) and `RESEND_FROM_EMAIL` (verified sender, required for real email). Health readiness is config presence, not live connectivity. The branch adds no npm dependencies or TypeScript. No real Claude or Resend requests were made.

The user has verified the preceding phase and provided an iPhone widget screenshot. It is not evidence of this branch. A local Chromium viewport test could not run because the browser executable was missing (`/usr/lib/chromium/chromium: not found`). HTTP route and widget script tests pass; Safari on M6 still requires Nick.

## iPhone acceptance (after review, on the intended build)

1. Set credentials in Vercel for a controlled test environment; verify Resend's sending domain and provider spend limits. No automated public rollout before abuse controls. Check `/api/health` for `ready.ai=true` and `ready.email=true`. Verify the deployment is the M6 branch/commit, not the old production build. Nick alone decides if and when to merge.
2. Sign in with a fresh link and open the test business. Approve an accurate, harmless fact such as “We open at 9 a.m. on weekdays.” Ask “What are your hours?” using the widget. Verify answer contains only approved facts. In the Claude dashboard, confirm a real request occurred; an answer alone does not distinguish mock from live.
3. Ask “Do you sell bicycles?” when there is no approved fact about it. Confirm the message form appears. Submit ONE fictional message with an email address you control. Verify Resend accepts the owner notification, the actual owner inbox gets it, and the visitor sees acceptance instead of inbox-delivery assurance.
4. In My Boreallis, reply privately. Confirm the visitor's actual inbox receives the reply; before teaching, retry the question and ensure the answer remains unknown. Teach her with a nonprivate approved answer and check the next question. Do not use actual customer data or spend without limits.
5. Reply VERIFIED only if all three live flows pass. If a provider fails, check the dashboard/status first instead of repeatedly resending. No M7 work until verification.

## Verbatim offline command output


```text
$ npm ci
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

up to date in 353ms
$ npm run typecheck
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 typecheck
> node scripts/typecheck.mjs

Typecheck: 41 scripts read, 0 broken.
$ npm run lint
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 lint
> node scripts/lint.mjs

Lint: 73 files read, 0 problems.
$ npm run build
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 build
> node scripts/build.mjs

Build: 4 pages and stylesheets, 14 server functions, 0 problems.
$ npm run test:milestone-5
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 test:milestone-5
> node --test tests/milestone-1.mjs tests/milestone-2.mjs tests/milestone-3.mjs tests/milestone-4.mjs tests/milestone-5.mjs

✔ with no keys, health answers 200, is never cached and has the right shape (69.653716ms)
✔ with every key set, everything is ready and no value leaks (7.55964ms)
✔ a service with only some of its keys, or a blank one, is not ready (5.352604ms)
✔ health only answers GET, and the key checker has no web address (45.325377ms)
✔ .env.example lists the same names, with no values (1.934134ms)
✔ the entry page shows who it is and loads the live status (76.134554ms)
✔ no keys: /app is closed, /login explains what is missing, nothing crashes (115.317807ms)
✔ /login shows a form that works on a phone (5.80189ms)
✔ a full visit: ask for a link, sign in, see the right role, sign out (50.282136ms)
✔ the administrator is decided by the server, not the browser (60.32109ms)
✔ a made-up session, a stolen link and a wrong code are refused (36.862187ms)
✔ the link works in a different browser, once, and only when the button is pressed (41.453914ms)
✔ bad links, other websites and outages do not sign anyone in (38.041934ms)
✔ an old session is renewed without asking again (23.740146ms)
Sign-in email failed: 429 over_email_send_rate_limit
✔ bad emails, other websites, limits and outages are handled (28.576985ms)
✔ the database file protects every table it makes (1.207279ms)
✔ signed out: every address refuses with 401 and every page leads to /login (144.650921ms)
✔ a made-up pass is refused the same way (93.198182ms)
✔ no keys: still closed, and nothing crashes (72.637957ms)
✔ wrong details are refused with 400, and each mistake is named (246.622767ms)
✔ create, list and read a business. An owner named by the browser is ignored (41.55038ms)
✔ another customer gets 403 and sees nothing (82.646415ms)
✔ the pages: empty list, add a business, see it, add a fact (70.449058ms)
✔ too many businesses, and a database that is down (159.66457ms)
✔ the database file protects both new tables, and the example passes our own check (2.000003ms)
✔ wrong requests are refused with 400 (136.995577ms)
✔ an approved fact is the answer, word for word (20.016737ms)
✔ she says she does not know when no approved fact covers it (24.860125ms)
✔ many ways to ask: only the right fact, or none (3.880847ms)
✔ she always says she is an AI when asked (51.665579ms)
✔ emergencies go to 911 first, before anything else, even when the database is down (70.079702ms)
✔ errors never record what the visitor wrote (40.618126ms)
✔ no keys: the example business answers here, but never on Vercel (10.940222ms)
✔ the owner adds, teaches, edits and withdraws a fact (182.139551ms)
✔ old pages, mistakes, plain members and strange requests change nothing (44.34488ms)
✔ the tester has a visible AI label and four samples (5.755642ms)
✔ the database file opens only one narrow door to visitors (0.724251ms)
✔ THE LOOP: unknown question, message, private reply, Teach her, and the next visitor gets the answer (193.223705ms)
✔ wrong messages are refused with 400, and nothing is saved (138.974023ms)
Message: the email to the owner failed
Message: the email to the owner failed
Message: could not save
✔ she never says "sent" unless the email was confirmed (30.419289ms)
Private reply: email dispatch not confirmed
✔ a failed private reply is never marked as sent (82.797192ms)
✔ only the right people see and answer messages (136.687153ms)
✔ errors never record what the visitor wrote, and the secret key never leaves the server (48.868786ms)
✔ the secret key is used only to take messages (33.5383ms)
Message: could not load the business
✔ no keys: the example business takes a practice message here, but never on Vercel (8.372234ms)
✔ a message that sounds like an emergency also gets the 911 advice (7.979662ms)
✔ safety rules still come before anything she was taught (1.348632ms)
✔ the widget is plain JavaScript in a shadow box, with a visible AI label (12.101202ms)
✔ no TypeScript, and no added packages (12.598651ms)
ℹ tests 49
ℹ suites 0
ℹ pass 49
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1077.304065
$ npm run test:milestone-6
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 test:milestone-6
> node --test tests/milestone-1.mjs tests/milestone-2.mjs tests/milestone-3.mjs tests/milestone-4.mjs tests/milestone-5.mjs tests/milestone-6.mjs

✔ with no keys, health answers 200, is never cached and has the right shape (65.250657ms)
✔ with every key set, everything is ready and no value leaks (7.97862ms)
✔ a service with only some of its keys, or a blank one, is not ready (4.747894ms)
✔ health only answers GET, and the key checker has no web address (19.993182ms)
✔ .env.example lists the same names, with no values (1.062962ms)
✔ the entry page shows who it is and loads the live status (10.669395ms)
✔ no keys: /app is closed, /login explains what is missing, nothing crashes (238.910478ms)
✔ /login shows a form that works on a phone (5.235769ms)
✔ a full visit: ask for a link, sign in, see the right role, sign out (39.356985ms)
✔ the administrator is decided by the server, not the browser (20.238241ms)
✔ a made-up session, a stolen link and a wrong code are refused (17.14491ms)
✔ the link works in a different browser, once, and only when the button is pressed (20.382809ms)
✔ bad links, other websites and outages do not sign anyone in (20.378632ms)
✔ an old session is renewed without asking again (11.897375ms)
Sign-in email failed: 429 over_email_send_rate_limit
✔ bad emails, other websites, limits and outages are handled (14.911055ms)
✔ the database file protects every table it makes (2.01808ms)
✔ signed out: every address refuses with 401 and every page leads to /login (136.042181ms)
✔ a made-up pass is refused the same way (150.856716ms)
✔ no keys: still closed, and nothing crashes (83.39672ms)
✔ wrong details are refused with 400, and each mistake is named (201.388426ms)
✔ create, list and read a business. An owner named by the browser is ignored (27.461318ms)
✔ another customer gets 403 and sees nothing (37.437684ms)
✔ the pages: empty list, add a business, see it, add a fact (65.225543ms)
✔ too many businesses, and a database that is down (83.683382ms)
✔ the database file protects both new tables, and the example passes our own check (1.112816ms)
✔ wrong requests are refused with 400 (169.8794ms)
✔ an approved fact is the answer, word for word (26.054979ms)
✔ she says she does not know when no approved fact covers it (18.51149ms)
✔ many ways to ask: only the right fact, or none (2.911636ms)
✔ she always says she is an AI when asked (38.509298ms)
✔ emergencies go to 911 first, before anything else, even when the database is down (39.341531ms)
✔ errors never record what the visitor wrote (24.272028ms)
✔ no keys: the example business answers here, but never on Vercel (20.333495ms)
✔ the owner adds, teaches, edits and withdraws a fact (85.633035ms)
✔ old pages, mistakes, plain members and strange requests change nothing (32.056196ms)
✔ the tester has a visible AI label and four samples (5.168367ms)
✔ the database file opens only one narrow door to visitors (0.678923ms)
✔ THE LOOP: unknown question, message, private reply, Teach her, and the next visitor gets the answer (305.585655ms)
✔ wrong messages are refused with 400, and nothing is saved (68.065647ms)
Message: the email to the owner failed
Message: the email to the owner failed
Message: could not save
✔ she never says "sent" unless the email was confirmed (28.496322ms)
Private reply: email dispatch not confirmed
✔ a failed private reply is never marked as sent (31.411279ms)
✔ only the right people see and answer messages (84.527605ms)
✔ errors never record what the visitor wrote, and the secret key never leaves the server (67.353475ms)
✔ the secret key is used only to take messages (20.765446ms)
Message: could not load the business
✔ no keys: the example business takes a practice message here, but never on Vercel (7.829546ms)
✔ a message that sounds like an emergency also gets the 911 advice (4.541332ms)
✔ safety rules still come before anything she was taught (0.479532ms)
✔ the widget is plain JavaScript in a shadow box, with a visible AI label (8.809783ms)
✔ no TypeScript, and no added packages (13.545933ms)
✔ M6 zero-key adapters never request external services (36.351006ms)
✔ Claude request uses native API, bounded tokens, tenant facts only, and renders original approved words (32.022204ms)
✔ Claude unknown, hallucinations, extra prose, truncated output and invalid references fail closed (15.222144ms)
✔ no facts, emergency, and AI disclosure bypass Claude even when configured (7.667062ms)
✔ Claude and Resend abort stalled upstream requests without logging input (27.161382ms)
✔ Resend only reports acceptance on 2xx plus nonblank id; never guesses a missing sender (10.007127ms)
✔ health indicates adapter readiness without any values and optional model is not required (12.873715ms)
✔ stubbed live route loop: question, unknown, owner notification, private reply, separate Teach her (54.392207ms)
✔ stubbed 5xx: owner notification recorded failed, private answer remains unsent draft (4.749986ms)
✔ configured Claude cannot convert a selected Friday opening fact into a closing or Monday answer (1.061349ms)
✔ deployed zero-key email practice saves the draft without falsely recording dispatch (2.727129ms)
ℹ tests 60
ℹ suites 0
ℹ pass 60
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1024.450635
$ git diff --check
```

Command sequence exit code: 0.

## PR #11 review follow-up

The original regression failed for “Open Friday 09:00–17:00” when asked the closing time. The targeted change accepts full clock ranges in the approved answer itself, retaining the single-time and day restrictions. New regression tests cover 24-hour and AM/PM ranges, another weekday, date/price ranges, and a range only in a question. No live provider request.

```text
$ npm run typecheck
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 typecheck
> node scripts/typecheck.mjs

Typecheck: 41 scripts read, 0 broken.
$ npm run lint
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 lint
> node scripts/lint.mjs

Lint: 73 files read, 0 problems.
$ npm run build
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 build
> node scripts/build.mjs

Build: 4 pages and stylesheets, 14 server functions, 0 problems.
$ npm run test:milestone-6
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 test:milestone-6
> node --test tests/milestone-1.mjs tests/milestone-2.mjs tests/milestone-3.mjs tests/milestone-4.mjs tests/milestone-5.mjs tests/milestone-6.mjs

✔ with no keys, health answers 200, is never cached and has the right shape (41.774632ms)
✔ with every key set, everything is ready and no value leaks (6.592902ms)
✔ a service with only some of its keys, or a blank one, is not ready (6.009694ms)
✔ health only answers GET, and the key checker has no web address (20.29259ms)
✔ .env.example lists the same names, with no values (1.031765ms)
✔ the entry page shows who it is and loads the live status (14.161865ms)
✔ no keys: /app is closed, /login explains what is missing, nothing crashes (82.701436ms)
✔ /login shows a form that works on a phone (4.138574ms)
✔ a full visit: ask for a link, sign in, see the right role, sign out (39.261948ms)
✔ the administrator is decided by the server, not the browser (38.703366ms)
✔ a made-up session, a stolen link and a wrong code are refused (21.442692ms)
✔ the link works in a different browser, once, and only when the button is pressed (21.799831ms)
✔ bad links, other websites and outages do not sign anyone in (31.489257ms)
✔ an old session is renewed without asking again (19.883975ms)
Sign-in email failed: 429 over_email_send_rate_limit
✔ bad emails, other websites, limits and outages are handled (22.588038ms)
✔ the database file protects every table it makes (1.041208ms)
✔ signed out: every address refuses with 401 and every page leads to /login (143.827517ms)
✔ a made-up pass is refused the same way (50.261517ms)
✔ no keys: still closed, and nothing crashes (32.076252ms)
✔ wrong details are refused with 400, and each mistake is named (124.791574ms)
✔ create, list and read a business. An owner named by the browser is ignored (27.357924ms)
✔ another customer gets 403 and sees nothing (24.697497ms)
✔ the pages: empty list, add a business, see it, add a fact (42.968081ms)
✔ too many businesses, and a database that is down (41.994863ms)
✔ the database file protects both new tables, and the example passes our own check (1.123783ms)
✔ wrong requests are refused with 400 (168.836251ms)
✔ an approved fact is the answer, word for word (24.117573ms)
✔ she says she does not know when no approved fact covers it (22.20409ms)
✔ many ways to ask: only the right fact, or none (4.299046ms)
✔ she always says she is an AI when asked (49.715259ms)
✔ emergencies go to 911 first, before anything else, even when the database is down (25.72232ms)
✔ errors never record what the visitor wrote (14.312381ms)
✔ no keys: the example business answers here, but never on Vercel (7.384815ms)
✔ the owner adds, teaches, edits and withdraws a fact (62.224308ms)
✔ old pages, mistakes, plain members and strange requests change nothing (24.205185ms)
✔ the tester has a visible AI label and four samples (3.59777ms)
✔ the database file opens only one narrow door to visitors (0.644692ms)
✔ THE LOOP: unknown question, message, private reply, Teach her, and the next visitor gets the answer (207.508194ms)
✔ wrong messages are refused with 400, and nothing is saved (66.743097ms)
Message: the email to the owner failed
Message: the email to the owner failed
Message: could not save
✔ she never says "sent" unless the email was confirmed (17.62464ms)
Private reply: email dispatch not confirmed
✔ a failed private reply is never marked as sent (20.115003ms)
✔ only the right people see and answer messages (44.177506ms)
✔ errors never record what the visitor wrote, and the secret key never leaves the server (26.639642ms)
✔ the secret key is used only to take messages (12.651249ms)
Message: could not load the business
✔ no keys: the example business takes a practice message here, but never on Vercel (5.902462ms)
✔ a message that sounds like an emergency also gets the 911 advice (9.314702ms)
✔ safety rules still come before anything she was taught (0.499091ms)
✔ the widget is plain JavaScript in a shadow box, with a visible AI label (8.290739ms)
✔ no TypeScript, and no added packages (9.826764ms)
✔ M6 zero-key adapters never request external services (8.056327ms)
✔ Claude request uses native API, bounded tokens, tenant facts only, and renders original approved words (9.170445ms)
✔ Claude unknown, hallucinations, extra prose, truncated output and invalid references fail closed (5.162176ms)
✔ no facts, emergency, and AI disclosure bypass Claude even when configured (3.095774ms)
✔ Claude and Resend abort stalled upstream requests without logging input (10.67071ms)
✔ Resend only reports acceptance on 2xx plus nonblank id; never guesses a missing sender (6.163826ms)
✔ health indicates adapter readiness without any values and optional model is not required (2.587458ms)
✔ stubbed live route loop: question, unknown, owner notification, private reply, separate Teach her (22.21684ms)
✔ stubbed 5xx: owner notification recorded failed, private answer remains unsent draft (2.192563ms)
✔ configured Claude cannot convert a selected Friday opening fact into a closing or Monday answer (0.790912ms)
✔ deployed zero-key email practice saves the draft without falsely recording dispatch (3.539513ms)
✔ a complete approved opening-to-closing range answers both questions without inventing times (2.83469ms)
✔ a range only in a taught question or a non-clock range does not imply closing time (0.859785ms)
ℹ tests 62
ℹ suites 0
ℹ pass 62
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 668.831102
$ git diff --check
```

Command sequence exit code: 0.
