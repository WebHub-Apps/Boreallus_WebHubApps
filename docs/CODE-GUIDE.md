# Code guide

What each file does, in plain English. **Update this in every pull request that adds, removes or changes the job of a file.** One or two lines each is enough.

## The three languages

- **HTML** is what's on the page: the words, buttons and boxes.
- **CSS** is how it looks: the colors, sizes and spacing.
- **JavaScript** is what happens: what a tap does, what gets saved, what loads.

## The app

| File | What it does |
| --- | --- |
| `app/index.html` | The page itself: the name and the system status box |
| `app/style.css` | How this app looks: layout, text sizes, buttons |
| `app/app.js` | Asks the server how it is doing and shows the answer |
| `app/api/health.mjs` | Runs on the server. Answers `/api/health` with which services have their keys |
| `app/api/_env.mjs` | Checks which keys exist. It only says yes or no, never the key itself |
| `app/api/hello.mjs` | The smallest server function. Copy it to start a new one |
| `app/vercel.json` | Short addresses. For example, `/login` leads to `app/api/login.mjs` |

## Signing in

| File | What it does |
| --- | --- |
| `app/api/login.mjs` | The `/login` page. It emails someone a link |
| `app/api/auth-confirm.mjs` | Where the link in our email lands. It shows a button that starts the session, in any browser |
| `app/api/auth-callback.mjs` | Where Supabase's standard link lands. It only works in the browser that asked |
| `app/api/auth-signout.mjs` | Ends the session |
| `app/api/workspace.mjs` | The signed-in `/app` page, with a read-only meter for each business |
| `app/api/_session.mjs` | Answers "who is this?" and talks to Supabase |
| `app/api/_page.mjs` | Builds the pages the server writes |
| `supabase/migrations/0001_auth_profiles_orgs.sql` | Makes the tables for people and businesses, and the rules for who sees what |

## Adding a business

| File | What it does |
| --- | --- |
| `app/api/page-new-business.mjs` | The `/app/new` page: the form for a new business |
| `app/api/page-business.mjs` | One business: its facts, Teach her, Try her, and its look |
| `app/api/_business.mjs` | Checks what was typed, saves it and reads it back |
| `app/api/_form.mjs` | Builds the boxes in our forms and shows mistakes beside them |
| `app/forms.js` | Shows "Saving…" and stops a second tap from saving twice |
| `app/api/businesses.mjs` | The same list, read and create, as data instead of a page |
| `app/api/facts.mjs` | The same for facts |
| `app/api/_json.mjs` | Helpers for the addresses that answer with data |
| `supabase/migrations/0002_core_domain_tables.sql` | Makes the tables for looks and facts, and the rules for who sees what |

## How she answers

| File | What it does |
| --- | --- |
| `app/api/agent.mjs` | `/api/agent`: routes emergencies, checks the business and reserves usage before answering from approved facts |
| `app/api/_engine.mjs` | Her rules, in order: emergencies, "are you an AI?", approved facts, "I don't know" |
| `app/api/_example.mjs` | A made-up business for trying her with no keys. Never used on Vercel |
| `app/tester.js` | The "Try her" box on a business's page |
| `supabase/migrations/0003_fact_approval.sql` | Adds approval to facts, and the one thing visitors may read |

## Messages and the chat on a website

| File | What it does |
| --- | --- |
| `app/boreallis.js` | The isolated original characters, chat layouts, owner preview and optional browser voice |
| `app/api/look.mjs` | Public GET: reads only saved visitor-facing display settings |
| `app/api/_look.mjs` | Validates and saves look preferences with the signed-in owner token; checks registered embed origins |
| `app/api/_look-form.mjs` | Owner look picker, instant preview and install snippet |
| `supabase/migrations/0005_widget_look_voice.sql` | Adds default-off voice preference, RLS-scoped updates and narrowly scoped public look/origin functions |
| `docs/M7-DB-VERIFY.sql` | Read-only check to run after migration before merging |
| `app/widget-test.html` | A pretend website for testing the widget |
| `app/api/message.mjs` | `/api/message`: saves a visitor's message and records confirmed email dispatch |
| `app/api/page-messages.mjs` | The Messages page: a private reply and Teach her, kept separate |
| `app/api/_messages.mjs` | Checks, saves and reads messages. Uses the secret key only for visitor handoff |
| `app/api/_ai.mjs` | The AI adapter. Claude selects approved facts; the server repeats their original words. Zero-key practice uses the old rules |
| `app/api/_email.mjs` | The email adapter. Resend acceptance needs an email ID; practice sends nothing |
| `supabase/migrations/0004_messages.sql` | Makes the messages table and its rules, and lets a fact remember its question |

## Monthly replies and beta access

| File | What it does |
| --- | --- |
| `app/api/_usage.mjs` | Reserves and settles replies, calls the admin RPCs and reads meters with a member’s token. Includes the local example counter |
| `app/api/_control.mjs` | Checks the confirmed admin session, validates settings and renders the shared read-only meter |
| `app/api/page-control-room.mjs` | Serves the phone-friendly page and settings form at `/app/control-room` |
| `app/api/control-room.mjs` | Serves the same admin reads and updates as JSON at `/api/control-room` |
| `supabase/migrations/0006_usage.sql` | Adds monthly counters, temporary reservations, five beta seats, permissions and database functions |
| `docs/M8-DB-VERIFY.sql` | Runs seven read-only checks after the migration |
| `docs/decisions/0007-monthly-replies.md` | Explains the access rules and how simultaneous questions share the last slot |

## The tools that check our work

| Command | File | What it does |
| --- | --- | --- |
| `npm run dev` | `scripts/serve.mjs` | Runs the app on your own computer |
| `npm run typecheck` | `scripts/typecheck.mjs` | Makes sure no script has broken code |
| `npm run lint` | `scripts/lint.mjs` | Finds small mistakes and secret keys left in files |
| `npm run build` | `scripts/build.mjs` | Makes sure no file is missing before going online |
| `npm run test:milestone-1` | `tests/milestone-1.mjs` | Asks the app real questions and checks the answers |
| `npm run test:milestone-2` | `tests/milestone-2.mjs` | Signs in and out with a pretend Supabase. Also runs the Milestone 1 test |
| `npm run test:milestone-3` | `tests/milestone-3.mjs` | Adds and reads businesses with a pretend Supabase. Also runs the earlier tests |
| `npm run test:milestone-4` | `tests/milestone-4.mjs` | Asks her questions and approves facts. Also runs the earlier tests |
| `npm run test:milestone-5` | `tests/milestone-5.mjs` | Runs the whole loop, from question to taught answer. Also runs the earlier tests |
| `npm run test:milestone-6` | `tests/milestone-6.mjs` | Runs earlier tests plus stubbed Claude, Resend, and the live-shaped route loop |
| `npm run test:milestone-7` | `tests/milestone-7.mjs` | Earlier tests plus 20 look combinations, owner restrictions, browser voice doubles and preview |
| `npm run test:milestone-8` | `tests/milestone-8.mjs` and `tests/m8-widget.mjs` | Earlier tests plus access, usage, concurrent requests, the message form, privacy and zero-key checks |
| `node tests/usage-race.mjs` | `tests/usage-race.mjs` and `tests/rls-milestone-8.sql` | Optional isolated PostgreSQL tests for roles, concurrent reservations and beta spots. Never run the fixture in Supabase |
| See the top of each file | `tests/rls-milestone-7.sql` | Disposable Postgres RLS regression test; never run on live project |
| See the top of each file | `tests/rls.sql` and `tests/rls-milestone-3.sql` to `-5.sql` | Checks the database rules by acting as different people |

`tests/business-example.json` is a made-up business that the tests share. `scripts/files.mjs` finds files for the other scripts. `package.json` holds the list of commands. `package-lock.json` is written by npm, so don't edit it.

## Ideas for later

| File | What it does |
| --- | --- |
| `docs/ideas/next_Steps.txt` | Ideas to build after all 10 milestones are verified |

## The brand, the same in every app

| File | What it does |
| --- | --- |
| `app/brand/brand.css` | Our colors and font |
| `app/brand/universe.js` | Our signature transition between screens |
| `app/brand/mark.svg` | The W logo |
| `app/brand/font.woff2` | The Jakarta font. Its license is in `font-license.txt` |

## Follow one tap

1. Someone taps **Check again**, which is a button in `index.html`.
2. `app.js` is listening for that tap and runs `checkHealth`.
3. `checkHealth` asks the server for `/api/health`.
4. `health.mjs` asks `_env.mjs` which keys exist and sends back yes or no for each service.
5. `app.js` adds one line to the page for each answer.

## Try it yourself

1. In `index.html`, change the words inside `<h1>` and reload the page. Then run `npm run test:milestone-1` and see the test notice. Change it back.
2. In `brand/brand.css`, change `--bg` to `#200030` and watch the background change.
3. In `app.js`, change `'Not set yet'` to your own words.

## Words we use

| Word | Meaning |
| --- | --- |
| Repo | The project's folder on GitHub |
| Branch | A separate copy where changes are made safely |
| Pull request | A request to add a branch's changes to the real app |
| Merge | Saying yes to a pull request |
| Deploy | Putting the app online |
| API key | A password one app uses to talk to another. Keep it secret |
| Environment variable | A named setting kept in Vercel, not in the code. This is where keys live |
| Health check | A page that says if the app is running |
| Test | A script that uses the app and checks the answers |
| Session | What remembers that you are signed in |
| Cookie | A small note the browser keeps for a website |
| Migration | A file that changes the database. Each one runs once, in order |
| Row Level Security (RLS) | Database rules for which rows each person can see |
| Organization | Our database's word for one business |
| JSON | A tidy way to write data so programs can read it |
| 400, 401, 403 | Answers that mean: wrong details, not signed in, not allowed |
| Adapter | One small file that talks to an outside service, so we can swap the service without touching the rest |
| Widget | A small piece of our app that runs on someone else's website |
| Shadow DOM | A sealed box in a page. The website's styles can't get in, and ours can't get out |

New words go here when they first come up.

See `docs/decisions/0005-live-provider-adapters.md` for the provider rules and `docs/M6-VERIFICATION.md` for the handoff evidence.
