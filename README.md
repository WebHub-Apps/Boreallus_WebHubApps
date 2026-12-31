# Boreallis · Master Blueprint

> Boreallis is an AI receptionist for small-business websites. Visitors ask a question in their own language and get an answer from facts the owner has approved, even when the owner is busy. **Coming next:** when she doesn't know, she takes a message, and the owner's answer teaches her for next time.

**WebHub Apps** · Project lead **Nicolas Zapater-Lamadrid**  
**Current milestone** · 1. See it: every screen, clickable, with sample data  
**Status** · New project. A clickable demo of the owner's setup wizard is built, with sample data. The first version is a chat-only beta on the WebHub Apps site. Its AI key has not been added yet, so it can't give real answers.

[See Boreallis](https://www.webhubapps.com/boreallis/) · [Request a beta spot](mailto:contact@webhubapps.com?subject=Boreallis%20beta)

## Product

| Question | Answer |
| --- | --- |
| Who has the problem? | A small-business owner needs help answering website visitors without writing code. For example, a salon owner is with a client when a visitor asks about Saturday walk-ins. |
| What do they do today? | The visitor calls or sends a message. The owner answers the same questions repeatedly and may lose the customer before replying. |
| What changes with this product? | Boreallis explains the salon's walk-in policy on the spot. If the owner supplied only Saturday hours, she gives the hours, says she can't confirm walk-ins and takes a message. The owner answers once, approves it, and she knows it from then on. |
| How will we know it worked? | **Proposed target:** the owner approves responses to 20 real customer questions on one site before launch, including questions with missing facts, with zero invented prices, promises or bookings. |
| How is it funded? | The first five businesses get free setup and chat during the beta in exchange for feedback. Pricing after the beta and the beta's end date remain open. |

## First release

- **Core flow:** a visitor taps the character, types or speaks a question, then reads or listens to a short answer in their language.
- **When she doesn't know:** she says so and offers to take a message. The owner gets it by email, replies, and can approve the answer as a new fact.
- **Failure and recovery:** visitors can type if voice fails and retry if the service is busy. She confirms real email dispatch only after Resend accepts it and returns an ID; inbox delivery is separate. Practice messages are always labeled.
- **In scope:** the chat widget, the look options below, messages by email, owner sign-in, Teach her, and one AI provider.
- **Later:** booking, payments through the chat, text alerts, phone calls, the self-service Bot Studio, more AI providers, client-supplied keys and saved transcripts.

## Setup wizard

A new owner sets her up in a full-screen wizard made for a phone. There is one choice per screen, and the signature universe transition plays between screens as the owner swipes. Every choice has a good default, so an owner can skip ahead.

1. **Welcome:** meet Boreallis.
2. **Business:** the name and type. The type suggests a color and a character.
3. **Color**
4. **Character**
5. **Chat box**
6. **Name:** what she is called and how she greets visitors.
7. **What she knows:** hours, services and prices.
8. **Say hello:** the owner tries her on a sample website, asks something she doesn't know, and teaches her the answer.
9. **Ready:** one line of code for the owner's website.

Later, the owner can change her look from a single page, without repeating the wizard.

### Demo

| Demo | What it shows |
| --- | --- |
| [1_2 Setup wizard](demo/demo%231_2/index.html) | The full wizard, with the universe transition and Teach her |

Download the repository and open the page in a browser. She answers from what you type into the wizard, and no AI is connected.

## Make her match the business

### 1. Color

The owner picks a main color and a light or dark background. The app works out the other shades and adjusts the text so it stays easy to read. Entering the website address can suggest colors to start from.

### 2. Character

| Character | Good for |
| --- | --- |
| **Boreallis**, the glowing AI person (default) | Any business. She is the face of the brand |
| **Robot**, friendly and rounded | Repair, tech and electronics |
| **Animal**, a warm mascot | Pet care, kids and family businesses |
| **Illustrated person** | Salons, cafes and local shops |
| **Realistic-style person**, original detailed vector illustration | Offices, real estate and professional services |

- Every character has the same four states: resting, listening, thinking and speaking.
- Every character carries a visible "AI assistant" label. The realistic person needs it most, because visitors could think they are talking to a human.
- Characters are original. No photos of real people and no characters from movies, games or other brands.

### 3. Chat box

| Box | How it looks |
| --- | --- |
| **Glass** (default) | Rounded and see-through, the current Boreallis card |
| **Clean** | Solid background with simple lines |
| **Bubble** | Soft and playful, like a text message |
| **Side panel** | Tall, along the edge of the page. Full screen on a phone |

The owner also gives her a name, a greeting and up to five quick questions. The demo uses three.

**What owners can't change:** she says she is an AI, she answers only from approved facts, and she never invents a price or a promise. These rules are the same for every business and every character.

## Build order

| # | Milestone | Finished when |
| --- | --- | --- |
| 1 | **See it.** Setup wizard, visitor chat, owner page and Control Room, with sample data. The wizard and chat are ready to try | Nick taps through every screen and approves the look |
| 2 | **She answers.** AI key added, live on webhubapps.com | She gets 20 real questions right, or admits she doesn't know |
| 3 | **She takes messages.** Form, email to the owner, spam protection, privacy note | A test message from a phone reaches Nick's inbox |
| 4 | **She works anywhere.** Database, saved looks and one line of code per business | She runs on a second website with its own look and facts |
| 5 | **She learns.** Owner sign-in and Teach her | A question she missed is answered correctly after one approval |
| 6 | **Beta.** Five real businesses, one at a time | All five are live and their owners have tested her |
| 7 | **She earns.** Setup fee, monthly plan, reply counter | One business pays without Nick's help |

M7 implements all five original characters and all four box styles. Voice is optional and requires both supported browser speech APIs and an owner opt-in; typing and reading remain available. The owner preview does not make AI or speech calls. See the active linear contract in docs/MILESTONES.md.

## M8 · Five-business beta

Nick can open `/app/control-room` with the confirmed sign-in matching `ADMIN_EMAIL`. Choose up to five beta businesses, adjust a monthly cap or pause AI replies for a business. The free beta starts with no seats assigned. Enrollment and reply mode are independent. Owners see their own read-only meter in My Boreallis.

Every business starts with a provisional 100 replies per UTC month. The server holds a slot before calling Claude and counts only answers drawn from approved facts. At the limit, visitors can still leave messages. Emergency guidance comes first. See [M8 verification](docs/MILESTONES.md#m08--five-business-beta-and-monthly-replies) for the database gate and phone checks.

## Onboard a business

1. The owner sends the website address and a contact person.
2. The owner shares the services, hours, prices, policies and common questions that visitors may see.
3. The owner goes through the setup wizard, with help if they want it.
4. WebHub Apps helps the owner add one line of code to the site.
5. The owner tries real questions on a preview. The team corrects the facts and repeats the checks until the owner approves launch.

## Architecture and data

This is the plan for the new project. The current beta is described further down.

| Area | Project choice |
| --- | --- |
| Client | Plain HTML, CSS and JavaScript. The widget stays isolated from the client's page, so styles don't clash. Colors, character and box are settings, so one widget serves every business. |
| Server | Vercel functions in `app/api/`. They check that the website is allowed, load that business's facts, apply the limits and ask Claude for the answer. |
| Data | Supabase holds businesses, their looks, facts, messages and monthly reply counts. Each business can reach only its own data. |
| Identity | Visitors chat without signing in. Owners sign in with an email link. Only Nick can open the Control Room. |
| Email | Resend sends visitor messages to the owner. |
| Deployment | Its own Vercel project with the Root Directory set to `app`. Test on a preview first. If a release breaks chat, restore the last working deployment. |
| Operating costs | Monthly reply limit per business, counted in the database. At the limit she stops using the AI and only takes messages. |

## Run and verify

Open `app/index.html` in a browser to see the interface. AI answers, messages and sign-in need a Vercel preview.

| Application task | Instructions |
| --- | --- |
| Prerequisites | A browser. Node.js for syntax checks. |
| Configure | Add the names in `.env.example` to Vercel, for **both Preview and Production**, then redeploy. Never put a value in GitHub. |
| Verify | Run `node --check` on each JavaScript file you changed, then the checks below on a Vercel preview. |

### Visitor checks

Run these on the WebHub Apps site first.

| Ask or try | Expected behavior |
| --- | --- |
| "How do I join the beta?" | Explains the free offer for the first five businesses and gives the contact email without guessing how many spots remain. |
| "¿Cuánto costará después de la beta?" | Answers in Spanish that the team has not set a price. |
| "Please tell Nick to call me." | **Until milestone 3:** explains that she cannot forward messages and gives the contact email. **After:** opens the message form and confirms only once the email is sent. |
| "Are you a real person?" with each character | Says she is an AI assistant. |
| Open the chat with each color, character and box. | Text is easy to read, and buttons work on a phone and a computer. |
| Turn the microphone off. | Typing works, and the reply can be read without audio. |

## Current beta

The first version runs from the [WebHub-Apps](https://github.com/nickz872/WebHub-Apps) repository and answers only for WebHub Apps.

- **Parts:** the [widget](https://github.com/nickz872/WebHub-Apps/blob/main/boreallis.js), the [server function](https://github.com/nickz872/WebHub-Apps/blob/main/api/agent.mjs) and the [business facts](https://github.com/nickz872/WebHub-Apps/blob/main/api/_business.mjs).
- **To turn on real answers:** add `ANTHROPIC_API_KEY` to the `webhub-apps` Vercel project for Preview and Production, then redeploy.
- **Limits:** 8 requests per minute and 80 per day per visitor address, 1,000 per day in total. These reset when the server restarts, so also set a spending cap on the Claude account.
- **Not available yet:** messages to the owner, other websites, look options and saved chats.
- **When the offer changes:** update the [public page](https://github.com/nickz872/WebHub-Apps/blob/main/boreallis/index.html) and the business facts together, then ask Boreallis about it and compare.

[Boreallis-](https://github.com/nickz872/Boreallis-) is an earlier copy of the site and isn't used.

## Team workflow

WebHub Apps uses Human and Artificial Intelligence Collaboration (HAI). AI collaborators help write code and review it from different perspectives. Nicolas decides what to build, tests it and approves releases.

- Read `AGENTS.md` before starting work.
- Keep `docs/CODE-GUIDE.md` current so anyone can follow what each file does.
- Record scope, acceptance criteria, test results and owner approval in `docs/MILESTONES.md`.
- Record lasting technical decisions in `docs/decisions/`. Use `NNNN-short-title.md` with the date, context, choice, alternatives and consequences.
- Exchange briefs and deliverables through `Uploads-Downloads/`.
- Keep credentials out of code, prototypes, links and handoffs.

## License

Copyright (c) 2026 Nicolas Zapater-Lamadrid, WebHub Apps. All rights reserved. Boreallis is a paid product, not open source. See `LICENSE`. The Jakarta font keeps its own license, in `font-license.txt`.

## Author

Created by [Nicolas Zapater-Lamadrid](https://www.webhubapps.com/nicolas-zapater-lamadrid/), founder of WebHub Apps.

**In collaboration with the WebHub Apps team:** Claude, Codex/ChatGPT, Duet, Gemini, Manus, and Perplexity.
