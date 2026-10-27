All UI must follow DESIGN.md. Read it before any front-end work.

- This is a clickable mockup for the WSUSA President: plain HTML/CSS/JS, no server, no build step. Open `index.html` directly.
- Real club names come from `data/clubs.js`. Everything else (people, events, check-ins, reviews) is fake and generated in `data/mock.js`; read it through the helpers that file exposes, not by recomputing stats in page code.
- Call the student government office **WSUSA** (never SIL).
- Pages: `index.html` (clubs), `events.html`, `dashboard.html` (role-based). Each loads `data/clubs.js`, `data/mock.js`, `js/auth.js`, `js/ui.js`, then its own script in `js/`.
- Permissions are defined only in `js/auth.js`. Demo profiles live in `data/mock.js` (`demoProfiles`); open `dashboard.html?as=student|officer|president|advisor|admin|system_admin`.
