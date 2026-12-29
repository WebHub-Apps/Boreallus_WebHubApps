# Code guide

What each file does, in plain English. **Update this in every pull request that adds, removes or changes the job of a file.** One or two lines each is enough.

## The three languages

- **HTML** is what's on the page: the words, buttons and boxes.
- **CSS** is how it looks: the colors, sizes and spacing.
- **JavaScript** is what happens: what a tap does, what gets saved, what loads.

## The app

| File | What it does |
| --- | --- |
| `app/index.html` | The page itself. Both starter screens are written here |
| `app/style.css` | How this app looks: layout, text sizes, buttons |
| `app/app.js` | What happens when someone taps a button |
| `app/api/hello.mjs` | Runs on the server and sends back a short message. Copy it to start a new server function |

## The brand, the same in every app

| File | What it does |
| --- | --- |
| `app/brand/brand.css` | Our colors and font |
| `app/brand/universe.js` | Our signature transition between screens |
| `app/brand/mark.svg` | The W logo |
| `app/brand/font.woff2` | The Jakarta font. Its license is in `font-license.txt` |

## Follow one tap

1. Someone taps **Get started**, which is a button in `index.html`.
2. `app.js` is listening for that tap and runs `goTo`.
3. `goTo` asks `universe.js` to play the transition.
4. Halfway through, `goTo` hides the first screen and shows the second.

## Try it yourself

1. In `index.html`, change the words inside `<h1>` and reload the page.
2. In `brand/brand.css`, change `--bg` to `#200030` and watch the background change.
3. In `app.js`, change the three `color` numbers and tap the button again.

## Words we use

| Word | Meaning |
| --- | --- |
| Repo | The project's folder on GitHub |
| Branch | A separate copy where changes are made safely |
| Pull request | A request to add a branch's changes to the real app |
| Merge | Saying yes to a pull request |
| Deploy | Putting the app online |
| API key | A password one app uses to talk to another. Keep it secret |

New words go here when they first come up.
