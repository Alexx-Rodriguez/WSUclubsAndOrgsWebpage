# WSUclubsAndOrgsWebpage
An institutional grade user friendly student club platform that hosts clubs and provides registration, attendance and tracking tools, as well as a platform for announcements, attendance tracking, events, and more.

Applied AI Lab project (Alex Rodriguez, Mauri Nicholls). This repo is a clickable prototype for WSUSA: plain HTML, CSS and JavaScript, no build step and no server. Club names are real (a snapshot of weberorgs.dserec.com); people, events, attendance and reviews are generated demo data.

**Try it live: https://alexx-rodriguez.github.io/WSUclubsAndOrgsWebpage/**

## Run it

Open the live site above, or open `index.html` from a copy of this repo (no install needed). Click **Sign in** to pick a demo profile: student, club officer (a president), faculty advisor, WSUSA admin, system admin, or **Demo / Presenter**.

**For presentations, sign in as Demo / Presenter.** It turns Demo mode on and opens a presenter home: **Start guided tour**, **Reset demo**, one-click **View as** buttons for each role, and links straight to key screens (check-in, Officer Hub, WSUSA forms, review queue, reports). You can also turn Demo mode on from **Display → Demo mode** (or `?demo=1`) while signed in as any role.

### Demo profiles

| Profile | Who | Sees |
|---|---|---|
| Student | Leah Young | Clubs, events, check-in, Connections, Start a Club, her own dashboard |
| Club officer (president) | Zoey Fisher, Pre-Law Association | Everything a student sees, plus the Officer Hub: check-in, attendance, members, events, files, announcements, **WSUSA forms** |
| Faculty advisor | Abigail Castillo | View-only reports for every club; assigns a new president for clubs she advises |
| WSUSA admin | Wyatt Walker | Every club: new club review queue, **officer forms** (upload blanks, accept or reject), university stats, PDF reports |
| System admin | David Larsen | Everything a WSUSA admin sees, plus platform settings |
| Demo / Presenter | (not a real person) | Presenter home: guided tour, reset, view-as each role, key-screen links |

Admins can see all clubs, but only student leaders use the Officer Hub.

### WSUSA officer forms

WSUSA requires forms from every club president. There are 3 placeholder forms until WSUSA provides the real ones.
- **WSUSA admins** (Dashboard → WSUSA Officer Forms) rename each form, set its due date, and upload the blank file. A table shows every club and its president with each form's status (not submitted, awaiting review, accepted, rejected), with filters and search. **Review** opens a club's submissions to accept, or reject with a reason.
- **Club presidents** (Officer Hub → WSUSA forms) download the blank form and upload the completed one. Rejections show WSUSA's reason and allow resubmitting. Other officers see the status only.
- Demo: uploads and decisions are saved in this browser (files over 500 KB keep only their name). Other clubs' statuses are generated.

## About the demo data

- **Real:** the 291 club names and descriptions publicly listed on weberorgs.dserec.com (snapshot from October 2026).
- **Generated:** everyone else — 4,000 students, advisors, events, check-ins, reviews, chat messages and form statuses. Demo email addresses all contain `demo` (e.g. `leah.young.demo62@mail.weber.edu`) so none can match a real WSU account.
- **Saved per browser:** anything a visitor changes (sign-in, RSVPs, proposals, form uploads, admin decisions) stays in their own browser. Visitors never see each other's changes. **Reset demo** clears it.
- **The demo semester** (Fall 2026) ends December 11, 2026. After that, "this semester" numbers switch to the last completed semester.

## Live site and updating it

The site is published with **GitHub Pages** from the `main` branch (root folder). Every push to `main` redeploys it automatically within a minute or two; progress shows under the repo's **Actions** tab. A "Page build failed" email right after two quick pushes is usually just a build GitHub cancelled because a newer one started.

To work on it: pull `main`, edit the files, open `index.html` locally to check, then commit and push.

## Pages

| Page | What it is |
|---|---|
| `index.html` | Club directory, search, "events coming up" |
| `club.html?id=…` | A club's page |
| `events.html` | Events list and month calendar |
| `checkin.html?event=…` | What an event's QR code opens |
| `network.html` | Member Connections (opt-in) |
| `messages.html` | Google Chat spaces |
| `start-a-club.html` | Rules, proposal form and review tracker |
| `dashboard.html` | Your dashboard (changes by role) |
| `officer.html` | Officer Hub for student leaders |
| `report.html?club=…` / `?scope=university` | Printable PDF reports |
| `help.html` | Help & FAQ |

Design rules are in `DESIGN.md`; notes for AI-assisted work are in `CLAUDE.md`.

## Going live with Google Calendar and Google Chat

The Google code is already written (`js/google.js`). Until the steps below are done, every Google feature runs in demo mode and says so.

1. **Host the site on https.** Google sign-in doesn't work from a file opened on your computer. The GitHub Pages site above already uses https, so it can serve as the origin while testing; for a real launch, WSU IT may prefer a weber.edu address.
2. **Create a Google Cloud project** (ideally under WSU's Google Workspace) and enable the **Google Calendar API** and **Google Chat API**.
3. **Configure a Chat app** in that project (Google Cloud console → Google Chat API → Configuration). The Chat API requires one, even for messages sent as the student.
4. **Create an OAuth client ID** (type: Web application). Add your https site address under *Authorized JavaScript origins* (for the GitHub Pages site: `https://alexx-rodriguez.github.io`).
5. **Ask WSU's Google Workspace admins to allow the app.** The Chat scopes are sensitive, so the university must approve it (or Google must verify it).
6. **Fill in `js/google-config.js`:**
   - `clientId`: the OAuth client ID from step 4 (it's public by design; never put a client secret here).
   - `chatSpaces`: each club's Chat space, e.g. `{ 179: "spaces/AAAA1234" }`.
   - `clubCalendars`: each club's Google Calendar ID, e.g. `{ 179: "abc123@group.calendar.google.com" }`.

What turns on when live:
- **Calendar:** "Add to calendar" writes to the student's own Google Calendar (after a confirmation). Officers' "Publish to club calendar" writes to the club's calendar, including repeating events. Club pages also list events officers added directly in Google Calendar.
- **Chat:** club chat panels and the Messages page read real messages (fetched fresh, never stored) and send replies as the student. "Message officers" starts a direct message.

Never put a Google Chat **webhook** URL in this code: anyone could read it from the browser and post to the space. Webhooks need a server.

## Under consideration (phase 2)

A real-time collaborative officer workspace (shared task board with live updates). It needs a server or a real-time service, so it waits until WSU IT provides hosting and a database.
