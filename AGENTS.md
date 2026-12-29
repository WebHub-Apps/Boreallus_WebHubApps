# WebHub Apps contributor instructions

## Before editing

1. Read the Master Blueprint in `README.md`, the active entry in `docs/MILESTONES.md`, and relevant decisions.
2. Check the current branch and working tree. Preserve existing work and verified behavior.
3. Identify the requested change and how to test it. Keep implementation within the assigned scope.

## Where things go

- App code goes in `app/`. Server functions go in `app/api/`. Only `app/` is published.
- Every app uses the shared look in `app/brand/`. Load `brand.css` first and use its colors and font. Keep app-specific styles in `app/style.css`.
- Use the universe transition in `app/brand/universe.js` between main screens.
- Keep code simple and readable: plain names, small files, and short comments that say why. Nick is learning from this code. Add a framework or package only when the blueprint calls for it.
- Show the screens first. Build a clickable version for Nick to see before connecting services.

## While working

- Keep prototype versions separate in `UI Prototypes/Prototype-N/`. Preserve the folder names, spaces, and capitalization.
- Use `Uploads-Downloads/README.md` to route handoffs. Review received files before using them.
- Keep real credentials, personal data, and private links out of tracked files. Document configuration with empty values in `.env.example`.
- When a decision changes the product or architecture, update the blueprint and record the rationale in `docs/decisions/`.

## Handoff and version control

- Run the checks appropriate to the change. State what passed, what failed, and what was simulated or untested.
- For UI changes, check a phone-sized viewport, keyboard navigation, and desktop layout. Distinguish browser emulation from a real device test.
- Summarize changed files, evidence, and outstanding risks. Update the milestone when its status changes.
- Update `docs/CODE-GUIDE.md` when a file is added, removed or given a new job.
- Never commit or push to `main`. Put changes on a branch and open a pull request. Only Nick merges, unless he says otherwise.
- Start every pull request with the plain-English note for Nick: what it changes, what to do, and whether the branch is safe to delete.
- Collaborators without GitHub access leave their work in their handoff folder.
