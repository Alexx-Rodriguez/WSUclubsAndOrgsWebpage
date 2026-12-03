// Role-based dashboard. Which sections appear is decided by the signed-in demo profile and js/auth.js.
const db = window.MockDB;
const { $, el, fmt, tile, badge, statusBadge, clubLink, eventRow, columnChart, downloadCsv, section, tiles, button, table } = UI;

const profile = Auth.currentProfile();
const main = $("#main");

// ---------- Page band ----------
const ROLE_TAG = { student: "student", advisor: "advisor", admin: "admin", system_admin: "system admin" };

/** Google Workspace connection card: Calendar and Chat, with connect / disconnect. */
function googleCard() {
  const card = el("aside", "google-card");
  card.setAttribute("aria-label", "Google Workspace account");
  const draw = () => {
    const rows = [
      ["calendar", "Google Calendar", "Sync club events to your calendar"],
      ["chat", "Google Chat", "Read and reply to club spaces"],
    ].map(([service, name, note]) => {
      const on = Google.isConnected(service);
      const row = el("div", "google-row");
      const text = el("div", "google-text");
      text.append(el("strong", "", name), badge(on ? "ok" : "muted", on ? "Connected" : "Not connected"), el("span", "tile-note", note));
      const action = on
        ? button("Disconnect", "btn-neutral btn-sm", () => {
            Google.disconnect(service);
            draw();
          })
        : button(Google.isLive() ? "Sign in with Google" : "Connect", "btn-secondary btn-sm", async () => {
            try {
              await Google.connect(service);
            } catch (err) {
              status.textContent = `Couldn't connect: ${err.message}`;
            }
            draw();
          });
      action.setAttribute("aria-label", `${on ? "Disconnect" : "Connect"} ${name}`);
      row.append(text, action);
      return row;
    });
    const status = el("p", "tile-note", Google.isLive() ? `Signed in as ${profile.user.email}` : "Demo mode: no real Google account is used.");
    card.replaceChildren(el("span", "tile-label", "Google Workspace"), ...rows, status);
  };
  draw();
  return card;
}

// ---------- Demo / Presenter home ----------
const PRESENTER_ROLE_ORDER = ["student", "officer", "advisor", "admin", "system_admin"];

function presenterBand() {
  const band = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  const row = el("div", "band-eyebrow");
  row.append(el("p", "eyebrow", "Demo / Presenter"), el("span", "role-tag", "demo"));
  inner.append(
    row,
    el("h1", "page-title", "Presenter controls"),
    el("p", "hero-lede", "Everything you need to show the platform: run the guided tour, jump into any role, or open a specific screen. Demo mode is on, so check-in can pretend it's event time."),
  );
  const actions = el("div", "dlg-actions");
  actions.append(
    button("Start guided tour", "btn-primary btn-lg", () => window.Tour?.start()),
    button("Reset demo", "btn-secondary btn-lg", () => {
      if (!window.confirm("Reset the demo? This clears messages, RSVPs, check-ins, proposals, form uploads and decisions saved in this browser.")) return;
      try {
        Object.keys(localStorage)
          .filter((k) => k.startsWith("wsuClubsDemo:") && !["theme", "textSize", "demoMode", "profile"].includes(k.slice("wsuClubsDemo:".length)))
          .forEach((k) => localStorage.removeItem(k));
      } catch {
        /* storage unavailable */
      }
      location.reload();
    }),
  );
  inner.append(actions);
  band.append(inner);
  return band;
}

function presenterSections() {
  // View as each role
  const roles = section("View the site as…");
  const grid = el("div", "org-grid");
  for (const key of PRESENTER_ROLE_ORDER) {
    const p = db.demoProfiles.find((x) => x.key === key);
    const user = db.getUser(p.userId);
    const card = el("article", "org-card");
    const club = p.clubId ? db.getClub(p.clubId) : null;
    card.append(el("span", "card-category", p.roleLabel), el("span", "lead-name", user.name), el("p", "card-blurb", p.summary));
    if (club) card.append(el("p", "tile-note", `Leads ${club.name}`));
    const go = button(`View as ${p.roleLabel.replace(/ \(.*\)/, "")}`, "btn-primary btn-sm align-start", () => Auth.signIn(key));
    card.append(go);
    grid.append(card);
  }
  roles.append(grid, el("p", "muted-text", "To come back here, open the profile button in the header and choose Demo / Presenter."));

  // Key screens, already set to the right role
  const club = db.getClub(db.demoProfiles.find((x) => x.key === "officer").clubId);
  const next = db.upcomingEvents({ clubId: club.id, limit: 1 })[0];
  const screens = section("Jump to a key screen");
  const links = [
    ["Club directory", "Search, filter and sort all 291 clubs", "index.html#directory", null],
    ["A club's page", `${club.name}, as a member`, `club.html?id=${club.id}`, "student"],
    ["Student check-in", "What a student sees after scanning the QR code", next ? `checkin.html?event=${next.id}&sim=1` : "events.html", "student"],
    ["Officer Hub", "Live check-in, attendance, members, events", `officer.html?club=${club.id}`, "officer"],
    ["WSUSA forms (president)", "Download, upload and resubmit required forms", `officer.html?club=${club.id}#forms`, "officer"],
    ["New club review queue", "WSUSA approves or requests changes", "dashboard.html", "admin"],
    ["University report (PDF)", "The numbers WSUSA needs, ready to print", "report.html?scope=university", "admin"],
    ["Advisor oversight", "Advised clubs, stats and assigning a president", "dashboard.html", "advisor"],
    ["Start a club", "Rules, proposal form and review tracker", "start-a-club.html", "student"],
    ["Member Connections", "Opt-in peer directory and club overlap", "network.html", "student"],
  ];
  const ul = el("ul", "screen-links");
  for (const [title, note, page, as] of links) {
    const li = el("li");
    const [path, hash] = page.split("#");
    const a = el("a", "screen-link");
    a.href = as ? `${path}${path.includes("?") ? "&" : "?"}as=${as}${hash ? `#${hash}` : ""}` : page;
    a.append(el("strong", "", title), el("span", "tile-note", `${note}${as ? ` · as ${db.demoProfiles.find((x) => x.key === as).roleLabel}` : ""}`));
    li.append(a);
    ul.append(li);
  }
  screens.append(ul, el("p", "muted-text", "These links switch the signed-in role (except the check-in preview)."));

  // What's real and what isn't
  const o = db.overview();
  const facts = section("About the demo data");
  facts.append(
    tiles(
      tile("Real club names", String(db.clubs.length), "From weberorgs.dserec.com"),
      tile("Generated students", fmt.num(db.users.filter((u) => u.role === "student").length), "Fake people"),
      tile("Generated check-ins", fmt.num(o.checkIns), `This semester (${o.term})`),
      tile("Google", Google.isLive() ? "Live" : "Demo", Google.isLive() ? "Calendar and Chat are connected" : "See README to connect Calendar and Chat"),
    ),
    el("p", "muted-text", `The demo semester ends ${fmt.longDate.format(db.config.semesters[2].end)}. Everything people change is saved in this browser only.`),
  );
  return [roles, screens, facts];
}

function pageBand() {
  if (profile?.user.role === "demo") return presenterBand();
  const band = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  if (!profile) {
    inner.append(el("p", "eyebrow", "Dashboard"), el("h1", "page-title", "Sign in to see your dashboard"), el("p", "hero-lede", "Pick a demo profile to see what students, officers, advisors and WSUSA administrators each see."));
    inner.append(button("Choose a demo profile", "btn-primary btn-lg align-start", UI.openSignIn));
    band.append(inner);
    return band;
  }
  const grid = el("div", "container band-grid");
  inner.classList.remove("container");
  const eyebrowRow = el("div", "band-eyebrow");
  eyebrowRow.append(el("p", "eyebrow", `Personal Dashboard · ${profile.roleLabel}`), el("span", "role-tag", ROLE_TAG[profile.user.role]));
  const lede = el("p", "hero-lede", `Verified through WSU single sign-on as ${profile.user.email} (demo). `);
  const sw = el("button", "link-inline", "Switch profile");
  sw.type = "button";
  sw.addEventListener("click", UI.openSignIn);
  lede.append(sw);
  inner.append(eyebrowRow, el("h1", "page-title", `Welcome back, ${profile.user.first}`), lede);
  grid.append(inner, googleCard());
  band.append(grid);
  return band;
}

// ---------- Student: your clubs and attendance ----------
function studentSection() {
  const userId = profile.user.id;
  const mine = db.studentClubSummary(userId);
  const s = section("Your clubs");
  const attended = mine.reduce((n, m) => n + m.attendedThisTerm, 0);
  s.append(
    tiles(
      tile("Clubs", String(mine.length), mine.some((m) => m.status === "pending") ? "Includes pending requests" : "You're a registered member"),
      tile("Events attended", String(attended), `${db.currentTerm()?.name ?? ""} so far`),
      tile("Active in", `${mine.filter((m) => m.active).length} of ${mine.length}`, "Last 31 days or last 2 events", "ok"),
      tile("Clubs you can review", String(mine.filter((m) => m.canReview).length), "After attending 3 events"),
    ),
  );
  s.append(
    table(
      [
        { label: "Club", render: (m) => clubLink(m.club) },
        { label: "Your role", render: (m) => (m.status === "pending" ? "Pending approval" : m.roleLabel) },
        { label: "Your status", render: (m) => badge(m.active ? "ok" : "muted", m.active ? "Active" : "Not active") },
        { label: "This semester", num: true, render: (m) => String(m.attendedThisTerm) },
        { label: "Last attended", render: (m) => (m.lastAttended ? fmt.date.format(m.lastAttended) : "—") },
        {
          label: "Review",
          render: (m) => {
            if (!m.canReview) return el("span", "muted-text", `${m.attendedTotal} of 3 events`);
            const b = button("Leave a review", "btn-neutral btn-sm", () => {
              b.textContent = "Thanks (demo)";
              b.disabled = true;
            });
            return b;
          },
        },
      ],
      mine,
      { caption: "Your clubs" },
    ),
  );

  const clubIds = new Set(mine.map((m) => m.clubId));
  const upcoming = db.upcomingEvents({ limit: Infinity }).filter((e) => clubIds.has(e.clubId)).slice(0, 5);
  const evSection = section("Coming up in your clubs", Object.assign(el("a", "link-more", "All events →"), { href: "events.html" }));
  const ul = el("ul", "event-list");
  ul.append(...(upcoming.length ? upcoming.map((ev) => eventRow(ev, { calendar: true })) : [el("li", "event-empty", "Nothing scheduled in your clubs yet.")]));
  evSection.append(ul);
  const tip = el("p", "info-box", "At an event? Point your phone's camera at the officer's QR code to check in. ");
  if (Prefs.demo() && upcoming[0]) {
    const demo = el("a", "side-link", "Demo: check in to your next event");
    demo.href = `checkin.html?event=${upcoming[0].id}&sim=1`;
    tip.append(demo);
  }
  evSection.append(tip);

  const history = db
    .studentAttendance(userId)
    .sort((a, b) => b.at - a.at)
    .slice(0, 8);
  const hist = section("Your recent check-ins");
  hist.append(
    table(
      [
        { label: "Date", render: (r) => fmt.date.format(r.at) },
        { label: "Event", render: (r) => r.event.title },
        { label: "Club", render: (r) => clubLink(r.club) },
        { label: "Checked in", render: (r) => fmt.time.format(r.at) },
      ],
      history,
      { caption: "Your recent check-ins" },
    ),
  );
  return [s, evSection, hist];
}

// ---------- Students: clubs recommended from what their clubs' members also join ----------
function recommendSection() {
  const mine = db.memberClubs(profile.user.id);
  const joined = new Set(mine.map((m) => m.clubId));
  const scores = new Map();
  for (const m of mine) {
    for (const o of db.clubOverlap(m.clubId)) {
      if (joined.has(o.club.id) || db.clubStatus(o.club.id).status === "inactive") continue;
      const cur = scores.get(o.club.id) || { club: o.club, score: 0, because: m.club, pct: 0 };
      cur.score += o.shared;
      if (o.pct > cur.pct) Object.assign(cur, { because: m.club, pct: o.pct });
      scores.set(o.club.id, cur);
    }
  }
  const picks = [...scores.values()].sort((a, b) => b.score - a.score).slice(0, 6);
  const s = section("Recommended for you");
  if (!picks.length) {
    s.append(el("p", "muted-text", "Join a club or two and we'll suggest clubs that their members also enjoy."));
    return s;
  }
  const grid = el("div", "tiles");
  for (const p of picks) {
    const card = el("div", "tile");
    const name = el("a", "lead-name rec-link", p.club.name);
    name.href = `club.html?id=${p.club.id}`;
    card.append(el("span", "tile-label", p.club.category), name, el("span", "tile-note", `${Math.round(p.pct * 100)}% of ${p.because.name} members also join`), statusBadge(p.club));
    grid.append(card);
  }
  s.append(grid);
  return s;
}

// ---------- Student leaders: link to the Officer Hub ----------
function leaderSection() {
  const led = Auth.ledClubIds(profile.user.id);
  if (!led.length) return null;
  const s = section("Clubs you lead");
  const grid = el("div", "tiles");
  for (const id of led) {
    const club = db.getClub(id);
    const stats = db.clubStats(id);
    const role = db.membershipsFor(profile.user.id).find((m) => m.clubId === id && m.status === "active" && m.role !== "member");
    const card = el("div", "tile");
    card.append(el("span", "tile-label", role.roleLabel), el("span", "lead-name", club.name), statusBadge(club));
    card.append(el("span", "tile-note", `${stats.members} members · ${stats.activeMembers} active · ${stats.pending} pending`));
    const go = el("a", "btn btn-primary btn-sm align-start", "Open Officer Hub");
    go.href = `officer.html?club=${id}`;
    card.append(go);
    grid.append(card);
  }
  s.append(grid);
  return s;
}

// ---------- Advisors and admins: view-only club reports for any club ----------
function clubReportSection(initialId) {
  const s = section("Club reports");
  s.id = "club-report";
  s.append(el("p", "info-box", "View-only. Student leaders run their club from the Officer Hub; you can see every club's numbers here, active or not."));

  const advised = Auth.advisedClubIds(profile.user.id);
  const picker = el("select", "input report-picker");
  picker.id = "report-club";
  const option = (c) => {
    const o = el("option", "", `${c.name}${db.clubStatus(c.id).status === "active" ? "" : ` (${db.clubStatus(c.id).label})`}`);
    o.value = c.id;
    return o;
  };
  const byName = [...db.clubs].sort((a, b) => a.name.localeCompare(b.name));
  if (advised.length) {
    const mine = el("optgroup");
    mine.label = "Clubs you advise";
    mine.append(...advised.map((id) => option(db.getClub(id))));
    const all = el("optgroup");
    all.label = "All clubs";
    all.append(...byName.map(option));
    picker.append(mine, all);
  } else {
    picker.append(...byName.map(option));
  }
  const label = el("label", "club-switch");
  label.htmlFor = "report-club";
  label.append(el("span", "field-label", "Club"), picker);
  const body = el("div", "report-body");
  s.append(label, body);

  function show(id) {
    const club = db.getClub(id);
    picker.value = String(id);
    const head = el("div", "report-head");
    const advisor = db.clubLeaders(id).find((l) => l.role === "advisor");
    head.append(el("h3", "h3-sub", club.name), statusBadge(club), el("span", "muted-text", `${club.type} · ${club.college} · Advisor: ${advisor ? advisor.user.name : "[none assigned]"}`));
    const actions = el("div", "dlg-actions");
    actions.append(button("View public page", "btn-neutral btn-sm", () => UI.openClub(club)));
    if (Auth.canExportClub(profile.user, id)) actions.append(button("Download attendance (CSV)", "btn-secondary btn-sm", () => ClubReport.exportAttendance(club)));
    actions.append(button("PDF report", "btn-secondary btn-sm", () => window.open(`report.html?club=${id}`, "_blank", "noopener")));
    if (Auth.canAssignPresident(profile.user, id)) actions.append(button("Assign a new president", "btn-primary btn-sm", () => openAssignPresident(club)));
    const lead = el("div", "subsection");
    lead.append(el("h3", "h3-sub", "Leadership & training"), ClubReport.leadership(club));
    body.replaceChildren(head, actions, ...ClubReport.overview(club), ClubReport.attendance(club), lead);
  }
  picker.addEventListener("change", () => {
    show(Number(picker.value));
    history.replaceState(null, "", `?club=${picker.value}#club-report`);
  });
  show(initialId);
  return { section: s, show };
}

function presidentOf(clubId) {
  return db.clubLeaders(clubId).find((l) => l.role === "president") || null;
}

/** Advisors only: pick any active student member of the club as its new president. Demo: not saved. */
function openAssignPresident(club) {
  const dlg = UI.makeDialog("assign-dialog", "assign-title");
  dlg.classList.add("dlg-narrow");
  [...dlg.children].forEach((c) => c.classList.contains("dlg-close") || c.remove());
  const body = el("div", "dlg-body");
  const title = el("h2", "dlg-title", "Assign a new president");
  title.id = "assign-title";
  const current = presidentOf(club.id);
  body.append(el("p", "eyebrow", club.name), title, el("p", "dlg-desc", current ? `Current president: ${current.user.name}. They'll become a regular member and stay in the club's role history.` : "This club has no president right now."));
  const candidates = db
    .attendanceMatrix(club.id, 8)
    .rows.filter((r) => !current || r.user.id !== current.user.id)
    .sort((a, b) => a.user.name.localeCompare(b.user.name));
  if (!candidates.length) {
    body.append(el("p", "info-box", "This club has no other registered members to choose from."));
  } else {
    const pick = el("select", "input");
    pick.id = "assign-pick";
    for (const r of candidates) {
      const o = el("option", "", `${r.user.name} · ${r.roleLabel}${r.active ? "" : " · not active"}`);
      o.value = r.user.id;
      pick.append(o);
    }
    const f = el("label", "field");
    f.htmlFor = "assign-pick";
    f.append(el("span", "field-label", "New president"), pick);
    const result = el("p", "assign-result");
    result.setAttribute("role", "status");
    const confirm = button("Make president", "btn-primary align-start", () => {
      const chosen = db.getUser(pick.value);
      result.replaceChildren(badge("ok", `${chosen.name} is now president of ${club.name} (demo: not saved)`));
      confirm.disabled = true;
      pick.disabled = true;
    });
    body.append(f, confirm, result);
  }
  dlg.append(body);
  dlg.showModal();
}

// ---------- Advisor: advised organizations (card grid) ----------
function advisorSection(report) {
  const advised = Auth.advisedClubIds(profile.user.id).map((id) => db.getClub(id));
  const s = section("Advised organizations");
  if (!advised.length) {
    s.append(el("p", "muted-text", "You aren't listed as an advisor for any club yet."));
    return s;
  }
  const all = advised.map((c) => ({ club: c, stats: db.clubStats(c.id) }));
  const members = all.reduce((n, r) => n + r.stats.members, 0);
  const active = all.reduce((n, r) => n + r.stats.activeMembers, 0);
  const withEvents = all.filter((r) => r.stats.avgAttendance !== null);
  const attendance = withEvents.length ? withEvents.reduce((n, r) => n + r.stats.avgAttendance, 0) / Math.max(1, withEvents.reduce((n, r) => n + r.stats.members, 0)) : null;
  const training = advised.reduce((n, c) => n + db.clubLeaders(c.id).filter((l) => l.trainingStatus === "pending").length, 0);
  const activeClubs = advised.filter((c) => db.clubStatus(c.id).status !== "inactive").length;
  const overviewRow = tiles(
      tile("Clubs advised", String(advised.length), `${activeClubs} active or in pilot`, "ok"),
      tile("Total members", String(members), "Across your clubs"),
      tile("Active members", String(active), members ? `${fmt.pct(active / members)} of members` : null),
      tile("Avg. attendance", fmt.pct(attendance), "Share of members per event"),
      tile("Officer training pending", String(training), training ? "Officers who still need training" : "Everyone is trained", training ? "warn" : null),
  );
  overviewRow.classList.add("tiles-five");
  s.append(overviewRow);
  const grid = el("div", "org-grid");
  for (const club of advised) {
    const stats = db.clubStats(club.id);
    const info = UI.clubProfile(club);
    const m = club.meeting;
    const card = el("article", "org-card");
    const name = el("a", "lead-name rec-link", club.name);
    name.href = `club.html?id=${club.id}`;
    const pres = presidentOf(club.id);
    card.append(
      el("span", "card-category", club.category),
      name,
      statusBadge(club),
      el("p", "card-blurb", info.description || "No description yet."),
      el("p", "tile-note", `Meets: ${info.meeting || `${m.building} ${m.room}`}`),
      el("p", "tile-note", `President: ${pres ? pres.user.name : "none"}`),
    );
    const training = db.clubLeaders(club.id).filter((l) => l.trainingStatus === "pending").length;
    const mini = el("dl", "org-stats");
    for (const [label, value] of [
      ["Members", String(stats.members)],
      ["Active", String(stats.activeMembers)],
      ["Avg. attendance", fmt.pct(stats.attendanceRate)],
      ["Retention", fmt.pct(stats.retention)],
      ["Training pending", String(training)],
    ]) {
      const item = el("div", training && label === "Training pending" ? "org-stat org-stat-warn" : "org-stat");
      item.append(el("dt", "", label), el("dd", "", value));
      mini.append(item);
    }
    card.append(mini);
    const actions = el("div", "row-actions");
    const view = el("a", "btn btn-primary btn-sm", "View club");
    view.href = `club.html?id=${club.id}`;
    const chat = button("Google Chat", "btn-secondary btn-sm", () => UI.openMessageOfficers(club));
    chat.setAttribute("aria-label", `Message ${club.name}'s officers in Google Chat`);
    const rep = button("Report", "btn-neutral btn-sm", () => {
      report.show(club.id);
      report.section.scrollIntoView({ behavior: "smooth" });
    });
    actions.append(view, chat, rep);
    card.append(actions);
    grid.append(card);
  }
  s.append(grid);
  return s;
}

// ---------- Upcoming events with Google Calendar sync ----------
function eventsSyncSection(clubIds, title) {
  const s = section(title);
  const ids = clubIds ? new Set(clubIds) : null;
  const events = db.upcomingEvents({ limit: Infinity }).filter((e) => !ids || ids.has(e.clubId)).slice(0, 8);
  if (!events.length) {
    s.append(el("p", "muted-text", "No upcoming events."));
    return s;
  }
  const synced = () => new Set(Store.get("syncedEvents", []));
  const list = el("ul", "event-list");
  for (const ev of events) {
    const li = UI.eventRow(ev, { showClub: true });
    li.querySelector(".event-tag")?.remove();
    const b = button("", "btn btn-sm");
    const draw = () => {
      const on = synced().has(ev.id);
      b.className = `btn btn-sm ${on ? "btn-neutral" : "btn-secondary"}`;
      b.textContent = on ? "Synced in Google Calendar" : "Sync to Calendar";
      b.disabled = on;
    };
    b.addEventListener("click", () =>
      UI.openCalendarConfirm(ev, {
        onAdded: () => {
          Store.set("syncedEvents", [...synced(), ev.id]);
          draw();
        },
      }),
    );
    draw();
    li.append(b);
    list.append(li);
  }
  s.append(list, el("p", "muted-text", "Syncing asks you to confirm the event and the calendar access first."));
  return s;
}

// ---------- WSUSA: required officer forms ----------
function formFileLink(file, label) {
  if (!file?.dataUrl) return el("span", "muted-text", file ? `${file.name || file.fileName} (name only in this demo)` : "No file");
  const a = el("a", "side-link", label || file.name || file.fileName);
  a.href = file.dataUrl;
  a.download = file.name || file.fileName;
  a.target = "_blank";
  return a;
}

function formsAdminSection() {
  const s = section("WSUSA Officer Forms");
  s.append(el("p", "muted-text", "Every club president completes these forms. Upload the blank forms here, track who has finished them, and accept or reject submissions."));

  // Blank forms: name, due date, file
  const templates = el("div", "form-grid-cards");
  function drawTemplates() {
    templates.replaceChildren(
      ...Forms.list().map((f) => {
        const card = el("article", "form-card");
        const title = el("input", "input");
        title.value = f.title;
        title.id = `tpl-title-${f.id}`;
        const due = el("input", "input");
        due.value = f.due;
        due.id = `tpl-due-${f.id}`;
        const file = el("input");
        file.type = "file";
        file.id = `tpl-file-${f.id}`;
        file.accept = ".pdf,.doc,.docx";
        const lbl = (text, control) => {
          const l = el("label", "field");
          l.htmlFor = control.id;
          l.append(el("span", "field-label", text), control);
          return l;
        };
        const status = el("p", "assign-result");
        status.setAttribute("role", "status");
        const saveBtn = button("Save form", "btn-secondary btn-sm align-start", async () => {
          Forms.setDetails(f.id, { title: title.value.trim() || f.title, due: due.value.trim() || f.due });
          if (file.files[0]) await Forms.setTemplate(f.id, file.files[0]);
          drawTemplates();
          drawTracker();
        });
        card.append(
          lbl("Form name", title),
          lbl("Due", due),
          el("p", "tile-note", "Current blank form: "),
          lbl(f.template ? "Replace the blank form" : "Upload the blank form", file),
          saveBtn,
          status,
        );
        card.querySelector(".tile-note").append(f.template ? formFileLink(f.template, f.template.name) : "not uploaded yet");
        return card;
      }),
    );
  }

  // Tracking: every club and its president
  const state = { filter: "all", q: "", shown: 25 };
  const tracker = el("div", "report-body");
  const FILTERS = [["all", "All clubs"], ["review", "Awaiting review"], ["missing", "Missing forms"], ["rejected", "Rejected"], ["complete", "All accepted"]];
  function drawTracker() {
    const forms = Forms.list();
    const rows = db.clubs.map((c) => ({ club: c, president: presidentOf(c.id), ...Forms.progress(c.id) }));
    const counts = {
      complete: rows.filter((r) => r.accepted === r.total).length,
      review: rows.reduce((n, r) => n + Object.values(r.statuses).filter((x) => x.status === "submitted").length, 0),
      rejected: rows.reduce((n, r) => n + Object.values(r.statuses).filter((x) => x.status === "rejected").length, 0),
      missing: rows.filter((r) => Object.values(r.statuses).some((x) => x.status === "missing")).length,
    };
    const tilesRow = tiles(
      tile("Clubs with all forms accepted", String(counts.complete), `of ${rows.length} clubs`, "ok"),
      tile("Submissions awaiting review", String(counts.review), "Accept or reject below", "warn"),
      tile("Rejected, waiting on resubmission", String(counts.rejected), null),
      tile("Clubs missing a form", String(counts.missing), null),
    );
    const match = (r) => {
      const v = Object.values(r.statuses).map((x) => x.status);
      if (state.filter === "review" && !v.includes("submitted")) return false;
      if (state.filter === "missing" && !v.includes("missing")) return false;
      if (state.filter === "rejected" && !v.includes("rejected")) return false;
      if (state.filter === "complete" && r.accepted !== r.total) return false;
      const q = state.q.trim().toLowerCase();
      return !q || `${r.club.name} ${r.president?.user.name ?? ""}`.toLowerCase().includes(q);
    };
    const list = rows.filter(match).sort((a, b) => Number(b.needsReview) - Number(a.needsReview) || a.accepted - b.accepted || a.club.name.localeCompare(b.club.name));
    const filterRow = el("div", "notif-tabs");
    filterRow.setAttribute("role", "group");
    filterRow.setAttribute("aria-label", "Filter clubs by form status");
    for (const [key, label] of FILTERS) {
      const b = button(label, "btn-sm filter-tab", () => {
        state.filter = key;
        state.shown = 25;
        drawTracker();
      });
      b.setAttribute("aria-pressed", String(state.filter === key));
      filterRow.append(b);
    }
    const search = el("input", "input table-search");
    search.type = "search";
    search.placeholder = "Filter by club or president";
    search.setAttribute("aria-label", "Filter by club or president");
    search.value = state.q;
    search.addEventListener("input", () => {
      state.q = search.value;
      state.shown = 25;
      clearTimeout(search._t);
      search._t = setTimeout(() => {
        drawTracker();
        tracker.querySelector(".table-search")?.focus();
      }, 250);
    });
    const tbl = table(
      [
        { label: "Club", render: (r) => clubLink(r.club) },
        { label: "President", render: (r) => r.president?.user.name ?? el("span", "muted-text", "No president") },
        ...forms.map((f, i) => ({ label: `Form ${i + 1}`, render: (r) => badge(Forms.STATUS[r.statuses[f.id].status].tone, Forms.STATUS[r.statuses[f.id].status].label) })),
        { label: "Accepted", num: true, render: (r) => `${r.accepted} of ${r.total}` },
        { label: "", render: (r) => button(r.needsReview ? "Review" : "Details", r.needsReview ? "btn-primary btn-sm" : "btn-neutral btn-sm", () => openFormReview(r.club, drawTracker)) },
      ],
      list.slice(0, state.shown),
      { caption: "Officer form status by club" },
    );
    const more = button("Show more clubs", "btn-secondary", () => {
      state.shown += 25;
      drawTracker();
    });
    more.hidden = list.length <= state.shown;
    const moreWrap = el("div", "more");
    moreWrap.append(more);
    tracker.replaceChildren(tilesRow, filterRow, search, el("p", "muted-text", `${list.length} clubs`), tbl, moreWrap);
  }
  drawTemplates();
  drawTracker();
  s.append(el("h3", "h3-sub", "The forms"), templates, el("h3", "h3-sub", "Who has completed them"), tracker, el("p", "muted-text", "Demo: other clubs' statuses are generated; uploads and decisions are saved in this browser only."));
  return s;
}

/** One club's three forms: open the file, accept, or reject with a reason. */
function openFormReview(club, onChange) {
  const dlg = UI.makeDialog("form-review-dialog", "form-review-title");
  dlg.classList.add("dlg-narrow");
  UI.resetDialog(dlg);
  const body = el("div", "dlg-body");
  const title = el("h2", "dlg-title", club.name);
  title.id = "form-review-title";
  const pres = presidentOf(club.id);
  body.append(el("p", "eyebrow", "Officer forms"), title, el("p", "muted-text", `President: ${pres ? `${pres.user.name} · ${pres.user.email}` : "none"}`));
  const list = el("div", "report-body");
  function draw() {
    const statuses = Forms.statusFor(club.id);
    list.replaceChildren(
      ...Forms.list().map((f) => {
        const rec = statuses[f.id];
        const st = Forms.STATUS[rec.status];
        const card = el("article", "form-card");
        card.append(el("strong", "form-title", f.title), badge(st.tone, st.label));
        if (rec.fileName) {
          const line = el("p", "tile-note");
          line.append(`Submitted ${rec.at ? fmt.date.format(new Date(rec.at)) : ""}${rec.by ? ` by ${rec.by}` : ""}: `, formFileLink({ name: rec.fileName, dataUrl: rec.dataUrl }, rec.fileName));
          card.append(line);
        }
        if (rec.note) card.append(el("p", "tile-note", `Note: ${rec.note}`));
        if (rec.reviewedBy) card.append(el("p", "tile-note", `Reviewed by ${rec.reviewedBy}${rec.reviewedAt ? ` on ${fmt.date.format(new Date(rec.reviewedAt))}` : ""}`));
        if (rec.status === "submitted") {
          const row = el("div", "row-actions");
          const accept = button("Accept", "btn-primary btn-sm", () => {
            Forms.review(club.id, f.id, "accepted", "", profile.user);
            draw();
            onChange?.();
          });
          const reject = button("Reject", "btn-secondary btn-sm", () => {
            reject.disabled = true;
            const ta = el("textarea", "input textarea");
            ta.id = `reject-${f.id}`;
            ta.rows = 2;
            ta.placeholder = "What does the president need to fix?";
            const l = el("label", "field");
            l.htmlFor = ta.id;
            l.append(el("span", "field-label", "Reason (the president sees this)"), ta);
            const err = el("p", "form-error");
            err.hidden = true;
            const send = button("Send rejection", "btn-primary btn-sm align-start", () => {
              if (!ta.value.trim()) return Object.assign(err, { textContent: "Give a reason the president can act on.", hidden: false });
              Forms.review(club.id, f.id, "rejected", ta.value.trim(), profile.user);
              draw();
              onChange?.();
            });
            card.append(l, err, send);
            ta.focus();
          });
          row.append(accept, reject);
          card.append(row);
        }
        return card;
      }),
    );
  }
  draw();
  body.append(list);
  dlg.append(body);
  dlg.showModal();
}

// ---------- WSUSA: new club review queue ----------
const PROPOSAL_LABEL = { review: ["Submitted", "warn"], changes: ["Changes requested", "muted"], approved: ["Approved", "ok"] };

/** Proposals students submitted on Start a Club (this browser) plus the sample queue. */
function allProposals() {
  const decisions = Store.get("proposalDecisions", {});
  const samples = db.sampleProposals.map((p) => ({ ...p, source: "sample", ...(decisions[p.id] || {}) }));
  const students = db.demoProfiles
    .map((dp) => ({ dp, prop: Store.get(`clubProposal:${dp.userId}`, null) }))
    .filter(({ prop }) => prop && prop.status && prop.status !== "draft")
    .map(({ dp, prop }) => ({
      id: `student-${dp.userId}`,
      source: "student",
      userId: dp.userId,
      name: prop.basics.name,
      category: prop.basics.category,
      type: prop.basics.type,
      mission: prop.mission.statement,
      founders: prop.members,
      advisor: prop.advisor,
      status: prop.status,
      feedback: prop.feedback,
      submittedAt: new Date(prop.submittedAt),
    }));
  return [...students, ...samples].sort((a, b) => (a.status === "review" ? 0 : 1) - (b.status === "review" ? 0 : 1) || b.submittedAt - a.submittedAt);
}

function decide(p, status, feedback = "") {
  const at = new Date().toISOString();
  if (p.source === "student") {
    const key = `clubProposal:${p.userId}`;
    Store.set(key, { ...Store.get(key, {}), status, feedback, decidedAt: at }); // the student's tracker updates
  } else {
    Store.set("proposalDecisions", { ...Store.get("proposalDecisions", {}), [p.id]: { status, feedback, decidedAt: at } });
  }
  Store.set("decisionLog", [{ at, name: p.name, status, by: profile.user.name, feedback }, ...Store.get("decisionLog", [])].slice(0, 20));
}

function reviewQueueSection() {
  const s = section("WSUSA New Club Review Queue");
  const body = el("div", "report-body");
  s.append(body);
  function draw() {
    const props = allProposals();
    const pending = props.filter((p) => p.status === "review").length;
    s.querySelector(".queue-count")?.remove();
    const counter = el("span", "queue-count", `${pending} pending`);
    counter.setAttribute("aria-live", "polite");
    s.querySelector(".section-head").append(counter);
    const cards = props.map((p) => {
      const card = el("article", "proposal-review");
      const [label, tone] = PROPOSAL_LABEL[p.status] || ["Submitted", "warn"];
      const meta = el("div", "review-meta");
      meta.append(el("span", "card-category", `${p.category} · ${p.type}`), badge(tone, label), el("span", "tile-note", `Submitted ${fmt.date.format(p.submittedAt)}${p.source === "sample" ? " · sample" : " · from Start a Club"}`));
      card.append(meta, el("h3", "h3-sub", p.name || "Untitled club"), el("p", "dlg-desc", p.mission || "No mission statement."));
      card.append(
        UI.definitionList([
          ["Founders", (p.founders || []).map((f) => `${f.name || "(name missing)"} · ${f.role} · ${f.email}`).join("\n")],
          ["Faculty advisor", `${p.advisor?.name || "(missing)"} · ${p.advisor?.email || ""}${p.advisor?.department ? ` · ${p.advisor.department}` : ""}`],
        ]),
      );
      if (p.feedback && p.status === "changes") card.append(el("p", "warn-banner", `Feedback sent: ${p.feedback}`));
      if (p.status === "review") {
        const actions = el("div", "row-actions");
        const approve = button("Approve Charter", "btn-primary btn-sm", () => {
          decide(p, "approved");
          draw();
        });
        const changes = button("Request Changes", "btn-secondary btn-sm", () => {
          changes.disabled = true;
          const box = el("div", "feedback-box");
          const ta = el("textarea", "input textarea");
          ta.id = `feedback-${p.id}`;
          ta.rows = 3;
          ta.maxLength = 1000;
          ta.placeholder = "What should the founders change? Be specific.";
          const label = el("label", "field");
          label.htmlFor = ta.id;
          label.append(el("span", "field-label", "Feedback for the founders"), ta);
          const err = el("p", "form-error");
          err.hidden = true;
          const send = button("Send Feedback", "btn-primary btn-sm", () => {
            if (!ta.value.trim()) {
              err.textContent = "Write feedback the founders can act on.";
              err.hidden = false;
              return;
            }
            decide(p, "changes", ta.value.trim());
            draw();
          });
          const cancel = button("Cancel", "btn-neutral btn-sm", () => {
            box.remove();
            changes.disabled = false;
          });
          const row = el("div", "row-actions");
          row.append(send, cancel);
          box.append(label, err, row);
          card.append(box);
          ta.focus();
        });
        actions.append(approve, changes);
        card.append(actions);
      }
      return card;
    });
    const log = Store.get("decisionLog", []);
    const logBox = el("div", "subsection");
    logBox.append(el("h3", "h3-sub", "Decision log"));
    if (!log.length) logBox.append(el("p", "muted-text", "No decisions yet."));
    else
      logBox.append(
        UI.table(
          [
            { label: "When", render: (d) => fmt.when.format(new Date(d.at)) },
            { label: "Club", render: (d) => d.name },
            { label: "Decision", render: (d) => (d.status === "approved" ? badge("ok", "Charter approved") : badge("muted", "Changes requested")) },
            { label: "By", render: (d) => d.by },
          ],
          log,
          { caption: "Decision log" },
        ),
      );
    body.replaceChildren(...(cards.length ? cards : [el("p", "muted-text", "No proposals waiting.")]), logBox, el("p", "muted-text", "Demo: approving doesn't create a real club. Decisions are saved in this browser, and students see them on their Start a Club page."));
  }
  draw();
  return s;
}

// ---------- WSUSA admin: university-wide ----------
function adminSections() {
  const o = db.overview();
  const s = section(`University overview · ${o.term}`, button("University report (PDF)", "btn-secondary btn-sm", () => window.open("report.html?scope=university", "_blank", "noopener")));
  s.append(
    tiles(
      tile("Active clubs", String(o.active), `of ${db.clubs.length} registered`, "ok"),
      tile("In pilot period", String(o.pilot), "New clubs, active by default", "warn"),
      tile("Inactive clubs", String(o.inactive), "Below 2 events or 8 members"),
      tile("Check-ins", fmt.num(o.checkIns), "This semester"),
      tile("Students checking in", fmt.num(o.students), "At least one event"),
    ),
  );
  const weeks = db.weeklyCheckIns();
  s.append(
    columnChart({
      title: `Check-ins per week, ${o.term}`,
      valueName: "check-ins",
      data: weeks.map((w) => ({ label: fmt.date.format(w.weekStart), tooltip: `Week of ${fmt.date.format(w.weekStart)}`, value: w.count })),
    }),
  );

  // Needs attention
  const att = section("Needs attention");
  const inactive = db.clubs.filter((c) => db.clubStatus(c.id).status === "inactive");
  const small = db.clubs.filter((c) => db.clubStatus(c.id).status !== "inactive" && db.clubStats(c.id).members < db.config.clubMinMembers);
  const training = db.trainingPending();
  const cols = el("div", "attention-grid");
  const panel = (title, count, items, render) => {
    const p = el("div", "tile");
    p.append(el("span", "tile-label", title), el("span", "tile-value", String(count)));
    const ul = el("ul", "attention-list");
    ul.append(...items.slice(0, 5).map((x) => render(x)));
    p.append(ul);
    if (count > 5) p.append(el("span", "tile-note", `and ${count - 5} more`));
    return p;
  };
  const li = (...kids) => {
    const node = el("li");
    node.append(...kids);
    return node;
  };
  cols.append(
    panel("Inactive clubs", inactive.length, inactive, (c) => li(clubLink(c))),
    panel("Under 8 members", small.length, small, (c) => li(clubLink(c), el("span", "muted-text", ` · ${db.clubStats(c.id).members} members`))),
    panel("Officer training pending", training.length, training, (t) => li(`${t.user.name} `, el("span", "muted-text", `· ${t.roleLabel}, ${t.club.name} · due ${fmt.date.format(t.trainingDue)}`))),
  );
  // Profiles students can't learn much from (real data: the old system's descriptions)
  const noDesc = db.clubs.filter((c) => !UI.clubProfile(c).description);
  cols.append(panel("No description", noDesc.length, noDesc, (c) => li(clubLink(c))));
  att.append(cols);

  // Possible duplicates for WSUSA to merge or keep
  const dupes = section("Possible duplicate clubs");
  const pairs = db.possibleDuplicates();
  dupes.append(el("p", "muted-text", "Found by comparing club names. Review each pair: merging keeps members and history together (demo: decisions aren't saved)."));
  if (!pairs.length) dupes.append(el("p", "muted-text", "No likely duplicates found."));
  else
    dupes.append(
      table(
        [
          { label: "Club", render: (p) => clubLink(p.a) },
          { label: "Possible duplicate", render: (p) => clubLink(p.b) },
          { label: "Why", render: (p) => p.reason },
          {
            label: "Decision",
            render: () => {
              const box = el("span", "row-actions");
              box.append(
                button("Merge", "btn-secondary btn-sm", () => (box.textContent = "Marked to merge (demo)")),
                button("Keep both", "btn-neutral btn-sm", () => (box.textContent = "Kept both (demo)")),
              );
              return box;
            },
          },
        ],
        pairs,
        { caption: "Possible duplicate clubs" },
      ),
    );

  return [s, att, dupes];
}

function allClubsSection(report) {
  const STATUS_ORDER = { active: 0, pilot: 1, inactive: 2 };
  const rows = db.clubs.map((c) => {
    const st = db.clubStats(c.id);
    return { club: c, status: db.clubStatus(c.id), ...st };
  });
  const COLUMNS = [
    { key: "name", label: "Club", sort: (r) => r.club.name, render: (r) => clubLink(r.club) },
    { key: "status", label: "Status", sort: (r) => STATUS_ORDER[r.status.status], render: (r) => statusBadge(r.club) },
    { key: "members", label: "Members", num: true, sort: (r) => r.members, render: (r) => String(r.members) },
    { key: "active", label: "Active", num: true, sort: (r) => r.activeMembers, render: (r) => String(r.activeMembers) },
    { key: "attendance", label: "Avg. attendance", num: true, sort: (r) => r.attendanceRate ?? -1, render: (r) => fmt.pct(r.attendanceRate) },
    { key: "retention", label: "Retention", num: true, sort: (r) => r.retention ?? -1, render: (r) => fmt.pct(r.retention) },
    { key: "rating", label: "Rating", num: true, sort: (r) => r.rating ?? -1, render: (r) => (r.rating === null ? "—" : r.rating.toFixed(1)) },
    {
      key: "actions",
      label: "Club data",
      render: (r) => {
        const box = el("span", "row-actions");
        box.append(
          button("Report", "btn-neutral btn-sm", () => {
            report.show(r.club.id);
            report.section.scrollIntoView({ behavior: "smooth" });
          }),
          button("CSV", "btn-neutral btn-sm", () => ClubReport.exportAttendance(r.club)),
        );
        box.lastChild.setAttribute("aria-label", `Download attendance for ${r.club.name} (CSV)`);
        return box;
      },
    },
  ];
  const state = { key: "members", dir: -1, q: "", shown: 25 };

  const exportBtn = button("Export all clubs (CSV)", "btn-secondary btn-sm", () => {
    downloadCsv("wsu-clubs-report.csv", [
      ["Club", "Status", "Type", "College", "Members", "Active members", "Avg attendance", "Retention", "Rating", "Reviews"],
      ...rows.map((r) => [r.club.name, r.status.label, r.club.type, r.club.college, r.members, r.activeMembers, fmt.pct(r.attendanceRate), fmt.pct(r.retention), r.rating?.toFixed(1) ?? "", r.reviewCount]),
    ]);
  });
  const s = section("All clubs", exportBtn);
  const search = el("input", "input table-search");
  search.type = "search";
  search.placeholder = "Filter clubs";
  search.setAttribute("aria-label", "Filter clubs");
  const holder = el("div");
  const more = button("Show more clubs", "btn-secondary");
  s.append(search, holder, Object.assign(el("div", "more"), {}));
  s.lastChild.append(more);

  function draw() {
    const col = COLUMNS.find((c) => c.key === state.key);
    const q = state.q.trim().toLowerCase();
    const list = rows
      .filter((r) => !q || r.club.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const x = col.sort(a);
        const y = col.sort(b);
        return (typeof x === "string" ? x.localeCompare(y) : x - y) * state.dir;
      });
    const t = table(
      COLUMNS.map((c) => ({ ...c, label: c.label })),
      list.slice(0, state.shown),
      { caption: "All clubs" },
    );
    // Sortable headers
    t.querySelectorAll("th").forEach((th, i) => {
      const c = COLUMNS[i];
      if (!c.sort) return;
      const b = el("button", "th-sort", c.label);
      b.type = "button";
      const on = c.key === state.key;
      th.setAttribute("aria-sort", on ? (state.dir === 1 ? "ascending" : "descending") : "none");
      if (on) b.append(el("span", "sort-arrow", state.dir === 1 ? " ↑" : " ↓"));
      b.addEventListener("click", () => {
        state.dir = on ? -state.dir : c.key === "name" ? 1 : -1;
        state.key = c.key;
        draw();
      });
      th.replaceChildren(b);
    });
    holder.replaceChildren(t);
    more.hidden = list.length <= state.shown;
  }
  search.addEventListener("input", () => {
    state.q = search.value;
    state.shown = 25;
    draw();
  });
  more.addEventListener("click", () => {
    state.shown += 25;
    draw();
  });
  draw();
  return s;
}

// ---------- System admin: platform settings ----------
function settingsSection() {
  const c = db.config;
  const s = section("Platform settings");
  s.append(el("p", "info-box", "Only system administrators see this. Demo: changes aren't saved."));
  const form = el("form", "settings");
  const number = (label, value, note) => {
    const f = el("label", "field");
    const input = el("input", "input");
    input.type = "number";
    input.value = value;
    input.min = 0;
    f.append(el("span", "field-label", label), input, el("span", "tile-note", note));
    return f;
  };
  const rules = el("fieldset", "settings-group");
  rules.append(
    el("legend", "h3-sub", "Activity rules"),
    number("Student active window (days)", c.studentActiveDays, "Attended any event in this many days..."),
    number("…or one of the last N events", c.studentLastEvents, "...or one of the club's most recent events"),
    number("Club minimum events", c.clubMinEvents, "Events held in the last completed semester"),
    number("Club minimum members", c.clubMinMembers, "Not required during the pilot period"),
    number("Events before reviewing", c.reviewMinEvents, "Same rule for every club"),
  );
  const toggle = (label, note, on) => {
    const f = el("label", "check toggle");
    const input = el("input");
    input.type = "checkbox";
    input.checked = on;
    const text = el("span");
    text.append(el("strong", "", label), el("br"), el("span", "tile-note", note));
    f.append(input, text);
    return f;
  };
  const features = el("fieldset", "settings-group");
  features.append(
    el("legend", "h3-sub", "Features"),
    toggle("AI assistant (Claude)", "Helps users set up clubs. Off until API funding is approved.", false),
    toggle("AI review of short answers", "Suggests feedback on officer training tests. Never replaces manual review.", false),
    toggle("Auto-approve joint events", "When one club tags another in an event.", false),
    toggle("Rotating QR codes", "On hold: some clubs print one QR code on a poster.", false),
  );
  const save = button("Save settings", "btn-primary", (e) => {
    e.preventDefault();
    save.textContent = "Saved (demo only)";
  });
  form.append(rules, features, save);
  s.append(form);
  return s;
}

// ---------- Role capabilities and permissions ----------
const SHIELD = `<svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4" stroke-linecap="round"/></svg>`;

function permissionsSection() {
  const s = section("Role capabilities & permissions");
  let can = [];
  let locked = [];
  const oversight = Auth.oversightPermissions(profile.user.role);
  if (oversight) {
    ({ can, locked } = oversight);
  } else {
    const roles = db.membershipsFor(profile.user.id).filter((m) => m.status === "active" && Auth.CLUB_ROLES.includes(m.role)).map((m) => m.role);
    const top = roles.sort((a, b) => Auth.CLUB_ROLES.indexOf(b) - Auth.CLUB_ROLES.indexOf(a))[0] || "member";
    can = Auth.capabilitiesFor(top);
    locked = Auth.lockedFor(top);
  }
  const panel = el("div", "perm-panel");
  const head = el("div", "perm-head");
  const icon = el("span", "perm-icon");
  icon.innerHTML = SHIELD;
  head.append(icon, el("div", ""));
  head.lastChild.append(el("span", "tile-label", profile.roleLabel), el("p", "tile-note", "Powers for your role on this platform. Defined in one place so every page follows the same rules."));
  const list = (title, items, tone) => {
    const box = el("div", "");
    box.append(el("h3", "field-label", title));
    const ul = el("ul", "perm-list");
    ul.append(...items.map((t) => {
      const li = el("li");
      li.append(badge(tone, t));
      return li;
    }));
    box.append(ul);
    return box;
  };
  const cols = el("div", "perm-grid");
  cols.append(list("You can", can, "ok"));
  if (locked.length) cols.append(list("Not part of your role", locked, "muted"));
  panel.append(head, cols);
  s.append(panel);
  return s;
}

/** The club with the most active members: a report with a chart and real numbers to open on. */
function mostActive(ids) {
  return [...ids].sort((a, b) => db.clubStats(b).activeMembers - db.clubStats(a).activeMembers)[0];
}

// ---------- Compose by role ----------
UI.renderChrome("dashboard");
main.append(pageBand());

if (profile) {
  const parts = [];
  const role = profile.user.role;
  const requested = Number(new URLSearchParams(location.search).get("club"));
  const valid = (id) => Boolean(id && db.getClub(id));

  if (role === "admin" || role === "system_admin") {
    const report = clubReportSection(valid(requested) ? requested : mostActive(db.clubs.map((c) => c.id)));
    const [overview, ...attention] = adminSections();
    parts.push(overview, reviewQueueSection(), formsAdminSection(), ...attention, allClubsSection(report), report.section, eventsSyncSection(null, "Upcoming campus events"));
    if (role === "system_admin") parts.push(settingsSection());
  } else if (role === "demo") {
    parts.push(...presenterSections());
  } else if (role === "advisor") {
    const advised = Auth.advisedClubIds(profile.user.id);
    const report = clubReportSection(valid(requested) ? requested : mostActive(advised.length ? advised : db.clubs.map((c) => c.id)));
    parts.push(advisorSection(report), eventsSyncSection(advised, "Events & calendar sync"), report.section);
  } else {
    const lead = leaderSection();
    if (lead) parts.push(lead);
    const [mineSection, ...rest] = studentSection();
    parts.push(mineSection, recommendSection(), ...rest);
  }
  if (role !== "demo") parts.push(permissionsSection());
  main.append(...parts);
  if (location.hash === "#club-report") document.getElementById("club-report")?.scrollIntoView();
}
