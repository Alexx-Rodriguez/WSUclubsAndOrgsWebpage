All UI must follow DESIGN.md. Read it before any front-end work.

- This is a clickable mockup for the WSUSA President: plain HTML/CSS/JS, no server, no build step. Open `index.html` directly.
- Real club names come from `data/clubs.js`. Everything else (people, events, check-ins, reviews) is fake and generated in `data/mock.js`; read it through the helpers that file exposes, not by recomputing stats in page code.
- Call the student government office **WSUSA** (never SIL).
- Pages: `index.html` (clubs), `events.html`, `dashboard.html` (about *you*; admins get university-wide), `officer.html` (Officer Hub: running a club). Each loads `js/store.js` + `js/prefs.js` in `<head>`, then `data/clubs.js`, `data/mock.js`, `js/auth.js`, `js/ui.js` (and `js/club-report.js` where club reports appear), then its own script.
- Roles: the Officer Hub is for student leaders only (officer, VP, president). Faculty advisors and WSUSA admins never get the hub; they get view-only club reports for every club on the dashboard. Advisors can assign a new president for clubs they advise. Don't put club-running tools on the dashboard.
- Google Calendar/Drive/Chat are demo screens. Never call Google APIs or put a Chat webhook URL in browser code.
- Permissions are defined only in `js/auth.js`. Demo profiles live in `data/mock.js` (`demoProfiles`); open `dashboard.html?as=student|officer|president|advisor|admin|system_admin`.
