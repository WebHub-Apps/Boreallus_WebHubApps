# M7 handoff: widget looks and optional voice

**Branch:** milestone-7-widget-voice. **Base:** 441c6f12bd0368008226b2105d9165db59cb4d7a.

**Not VERIFIED yet.** Automated verification uses zero real credentials and fake database/provider responses. A read-only live schema check confirmed looks already has character/chat_box, but lacks voice_enabled. No live schema change or live provider call from this work.

## Database-first merge gate

1. Open the Boreallis project in Supabase SQL Editor. Run exactly [0005_widget_look_voice.sql](../supabase/migrations/0005_widget_look_voice.sql) once. It adds one default-off flag, a column-limited owner/admin update grant/policy and two deliberately narrow public read functions. No new tables, no deletion or alteration of facts/messages.
2. Run [M7-DB-VERIFY.sql](M7-DB-VERIFY.sql) and confirm seven true columns before merging. The existing RLS SQL fixture [rls-milestone-7.sql](../tests/rls-milestone-7.sql) is for an empty disposable PostgreSQL database only, NOT the live project. It could not be executed here (no psql/server available).
3. Keep PR in draft until the database check passes; Nick alone merges. No new .env.example names.

## Live iPhone / Android / desktop acceptance (pending)

- After migration and deployment, sign in to My Boreallis and open a test business. Its saved name, greeting, questions, color, facts and approval settings should be unchanged.
- In How she looks, select each character (Boreallis, Robot, Animal, Drawn person, Realistic-style person) and each layout (Glass, Clean, Bubble, Side panel). Check preview immediately follows. Save and reload; test page must show the saved selection and visible AI assistant in both launcher and panel. Use the same embed snippet throughout.
- Try all 20 combinations at 375×812, on Android Chrome and desktop. Check no horizontal overflow, 44px+ tap targets, clear text and keyboard focus/escape on desktop. The widget is designed with 48px minimum buttons/inputs and viewport-sized styles; actual browser layout still needs verification. The local Chromium executable was missing and the cloud browser could not access the local server (ERR_CONNECTION_REFUSED).
- With voice disabled, type an approved question. Enable voice; save/reload. If browser lacks either Web Speech API, controls stay hidden. Supported browser: tap Mic, deny permission, then type and Ask. Allow permission only if desired, speak a fictional question, edit the transcript if needed, tap Ask. Tap Read reply to hear the displayed answer; disable voice and verify controls disappear.
- Test a known approved answer and an unknown question with owner email/private reply, using authorized fictional test details and provider cost limits. Confirm actual Claude handling and Resend inbox receipt separately; the simulated tests do not prove live provider delivery. Teach her remains separate.
- On a registered external website, paste the same snippet; normal public POSTs must work from its exact saved origin and fail from an unregistered origin. No public launch until M8 rate/usage controls.
- Reply VERIFIED only after the live checks pass. Do not start M8 before that.

## Verbatim offline command outputs


```text

$ npm ci
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

up to date in 444ms
exit 0

$ npm run typecheck
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 typecheck
> node scripts/typecheck.mjs

Typecheck: 45 scripts read, 0 broken.
npm notice
npm notice New major version of npm available! 11.21.3 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
exit 0

$ npm run lint
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 lint
> node scripts/lint.mjs

Lint: 79 files read, 0 problems.
exit 0

$ npm run build
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 build
> node scripts/build.mjs

Build: 4 pages and stylesheets, 15 server functions, 0 problems.
exit 0

$ npm run test:milestone-7
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> boreallis@0.1.0 test:milestone-7
> node --test tests/milestone-1.mjs tests/milestone-2.mjs tests/milestone-3.mjs tests/milestone-4.mjs tests/milestone-5.mjs tests/milestone-6.mjs tests/milestone-7.mjs

✔ with no keys, health answers 200, is never cached and has the right shape (173.371701ms)
✔ with every key set, everything is ready and no value leaks (20.90443ms)
✔ a service with only some of its keys, or a blank one, is not ready (4.958381ms)
✔ health only answers GET, and the key checker has no web address (20.01519ms)
✔ .env.example lists the same names, with no values (1.339378ms)
✔ the entry page shows who it is and loads the live status (10.544159ms)
✔ no keys: /app is closed, /login explains what is missing, nothing crashes (199.218223ms)
✔ /login shows a form that works on a phone (3.341405ms)
✔ a full visit: ask for a link, sign in, see the right role, sign out (68.482043ms)
✔ the administrator is decided by the server, not the browser (22.17842ms)
✔ a made-up session, a stolen link and a wrong code are refused (13.032709ms)
✔ the link works in a different browser, once, and only when the button is pressed (60.169307ms)
✔ bad links, other websites and outages do not sign anyone in (53.323039ms)
✔ an old session is renewed without asking again (12.14426ms)
Sign-in email failed: 429 over_email_send_rate_limit
✔ bad emails, other websites, limits and outages are handled (17.161941ms)
✔ the database file protects every table it makes (3.830212ms)
✔ signed out: every address refuses with 401 and every page leads to /login (133.27692ms)
✔ a made-up pass is refused the same way (189.407455ms)
✔ no keys: still closed, and nothing crashes (52.370375ms)
✔ wrong details are refused with 400, and each mistake is named (163.585915ms)
✔ create, list and read a business. An owner named by the browser is ignored (33.342363ms)
✔ another customer gets 403 and sees nothing (37.09704ms)
✔ the pages: empty list, add a business, see it, add a fact (53.819068ms)
✔ too many businesses, and a database that is down (55.003522ms)
✔ the database file protects both new tables, and the example passes our own check (1.083202ms)
✔ wrong requests are refused with 400 (217.746332ms)
✔ an approved fact is the answer, word for word (26.377087ms)
✔ she says she does not know when no approved fact covers it (13.462467ms)
✔ many ways to ask: only the right fact, or none (2.70144ms)
✔ she always says she is an AI when asked (28.853649ms)
✔ emergencies go to 911 first, before anything else, even when the database is down (28.17751ms)
✔ errors never record what the visitor wrote (45.0211ms)
✔ no keys: the example business answers here, but never on Vercel (12.475368ms)
✔ the owner adds, teaches, edits and withdraws a fact (90.643566ms)
✔ old pages, mistakes, plain members and strange requests change nothing (44.591103ms)
✔ the tester has a visible AI label and four samples (4.551148ms)
✔ the database file opens only one narrow door to visitors (0.377438ms)
✔ THE LOOP: unknown question, message, private reply, Teach her, and the next visitor gets the answer (285.413347ms)
✔ wrong messages are refused with 400, and nothing is saved (76.452032ms)
Message: the email to the owner failed
Message: the email to the owner failed
Message: could not save
✔ she never says "sent" unless the email was confirmed (15.427817ms)
Private reply: email dispatch not confirmed
✔ a failed private reply is never marked as sent (24.041724ms)
✔ only the right people see and answer messages (46.237338ms)
✔ errors never record what the visitor wrote, and the secret key never leaves the server (32.467493ms)
✔ the secret key is used only to take messages (13.349025ms)
Message: could not load the business
✔ no keys: the example business takes a practice message here, but never on Vercel (7.665061ms)
✔ a message that sounds like an emergency also gets the 911 advice (4.385888ms)
✔ safety rules still come before anything she was taught (0.640496ms)
✔ the widget is plain JavaScript in a shadow box, with a visible AI label (8.171883ms)
✔ no TypeScript, and no added packages (10.69083ms)
✔ M6 zero-key adapters never request external services (32.204707ms)
✔ Claude request uses native API, bounded tokens, tenant facts only, and renders original approved words (10.581395ms)
✔ Claude unknown, hallucinations, extra prose, truncated output and invalid references fail closed (9.685394ms)
✔ no facts, emergency, and AI disclosure bypass Claude even when configured (6.213332ms)
✔ Claude and Resend abort stalled upstream requests without logging input (15.401629ms)
✔ Resend only reports acceptance on 2xx plus nonblank id; never guesses a missing sender (10.528244ms)
✔ health indicates adapter readiness without any values and optional model is not required (1.379529ms)
✔ stubbed live route loop: question, unknown, owner notification, private reply, separate Teach her (34.55572ms)
✔ stubbed 5xx: owner notification recorded failed, private answer remains unsent draft (2.772317ms)
✔ configured Claude cannot convert a selected Friday opening fact into a closing or Monday answer (0.868258ms)
✔ deployed zero-key email practice saves the draft without falsely recording dispatch (2.299395ms)
✔ a complete approved opening-to-closing range answers both questions without inventing times (6.247335ms)
✔ a range only in a taught question or a non-clock range does not imply closing time (1.316744ms)
✔ zero-key look: only local example, no live fallback or overrides, no cache (12.916774ms)
✔ all 20 saved looks return only the published fields and persist across owner reload (113.19575ms)
✔ invalid choices and unauthorized look changes are refused without a PATCH (7.203264ms)
✔ registered cross-origin visitor posts use the same pipeline; unregistered sites do not reach AI or email (12.088426ms)
✔ all 20 widget combinations render distinct SVGs, selected style and AI label inside Shadow DOM (63.905255ms)
✔ no voice support or permission: typing works, no automatic capture; denial and silence recover (6.063177ms)
✔ voice fills the ordinary input, sends only on Ask, and plays the displayed answer on tap (5.732549ms)
✔ speech synthesis throws safely and closing cancels microphone; typed words are never overwritten (2.445505ms)
✔ schema is additive, updates only three settings and retains tenant-policy checks (1.030633ms)
✔ owner preview uses the same renderer, switches instantly, and never captures speech or calls providers (2.963094ms)
ℹ tests 72
ℹ suites 0
ℹ pass 72
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 891.334368
npm notice
npm notice New major version of npm available! 11.21.3 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
exit 0

$ git diff --check
exit 0

$ git diff --exit-code HEAD -- package-lock.json .env.example
exit 0

$ find app scripts tests -type f \( -name "*.ts" -o -name "*.tsx" \) | wc -l
0
```
