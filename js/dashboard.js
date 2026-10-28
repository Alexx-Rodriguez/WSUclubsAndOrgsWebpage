// Role-based dashboard. Which sections appear is decided by the signed-in demo profile and js/auth.js.
const db = window.MockDB;
const { $, el, fmt, tile, badge, statusBadge, clubLink, eventRow, columnChart, downloadCsv, section, tiles, button, table } = UI;

const profile = Auth.currentProfile();
const main = $("#main");

// ---------- Page band ----------
function pageBand() {
  const band = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  if (!profile) {
    inner.append(el("p", "eyebrow", "Dashboard"), el("h1", "page-title", "Sign in to see your dashboard"), el("p", "hero-lede", "Pick a demo profile to see what students, officers, advisors and WSUSA administrators each see."));
    inner.append(button("Choose a demo profile", "btn-primary btn-lg align-start", UI.openSignIn));
  } else {
    inner.append(el("p", "eyebrow", `Dashboard · ${profile.roleLabel}`), el("h1", "page-title", `Welcome back, ${profile.user.first}`));
    const lede = el("p", "hero-lede", `Signed in as ${profile.user.email} through WSU single sign-on (demo). `);
    const sw = el("button", "link-inline", "Switch profile");
    sw.type = "button";
    sw.addEventListener("click", UI.openSignIn);
    lede.append(sw);
    inner.append(lede);
  }
  band.append(inner);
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

// ---------- Advisor: clubs you advise ----------
function advisorSection(report) {
  const advised = Auth.advisedClubIds(profile.user.id).map((id) => db.getClub(id));
  const s = section("Clubs you advise");
  s.append(
    table(
      [
        { label: "Club", render: (c) => clubLink(c) },
        { label: "Status", render: (c) => statusBadge(c) },
        { label: "President", render: (c) => presidentOf(c.id)?.user.name ?? badge("warn", "None") },
        { label: "Members", num: true, render: (c) => String(db.clubStats(c.id).members) },
        { label: "Active", num: true, render: (c) => String(db.clubStats(c.id).activeMembers) },
        { label: "Avg. attendance", num: true, render: (c) => fmt.pct(db.clubStats(c.id).attendanceRate) },
        { label: "Training pending", num: true, render: (c) => String(db.clubLeaders(c.id).filter((l) => l.trainingStatus === "pending").length) },
        {
          label: "Report",
          render: (c) => {
            const box = el("span", "row-actions");
            // Assigning a president lives in the club's report, next to its leadership table.
            const open = button("Report", "btn-neutral btn-sm", () => {
              report.show(c.id);
              report.section.scrollIntoView({ behavior: "smooth" });
            });
            open.setAttribute("aria-label", `Open the report for ${c.name}`);
            box.append(open);
            return box;
          },
        },
      ],
      advised,
      { caption: "Clubs you advise" },
    ),
  );
  return s;
}

// ---------- WSUSA admin: university-wide ----------
function adminSections() {
  const o = db.overview();
  const s = section(`University overview · ${o.term}`);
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
  att.append(cols);

  return [s, att];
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
    { key: "type", label: "Type", sort: (r) => r.club.type, render: (r) => r.club.type },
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

// ---------- What this role can do ----------
function permissionsSection() {
  const s = section("What your role can do");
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
  const grid = el("div", "perm-grid");
  const list = (title, items, tone) => {
    const box = el("div", "tile");
    box.append(el("span", "tile-label", title));
    const ul = el("ul", "perm-list");
    ul.append(...items.map((t) => {
      const li = el("li");
      li.append(badge(tone, t));
      return li;
    }));
    box.append(ul);
    return box;
  };
  grid.append(list("You can", can, "ok"));
  if (locked.length) grid.append(list("Locked for your role", locked, "muted"));
  s.append(grid);
  return s;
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
    const report = clubReportSection(valid(requested) ? requested : [...db.clubs].sort((a, b) => a.name.localeCompare(b.name))[0].id);
    parts.push(...adminSections(), allClubsSection(report), report.section);
    if (role === "system_admin") parts.push(settingsSection());
  } else if (role === "advisor") {
    const advised = Auth.advisedClubIds(profile.user.id);
    const report = clubReportSection(valid(requested) ? requested : advised[0] ?? db.clubs[0].id);
    parts.push(advisorSection(report), report.section);
  } else {
    const lead = leaderSection();
    if (lead) parts.push(lead);
    parts.push(...studentSection());
  }
  parts.push(permissionsSection());
  main.append(...parts);
  if (location.hash === "#club-report") document.getElementById("club-report")?.scrollIntoView();
}
