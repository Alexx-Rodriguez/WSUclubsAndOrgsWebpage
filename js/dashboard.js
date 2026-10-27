// Role-based dashboard. Which sections appear is decided by the signed-in demo profile and js/auth.js.
const db = window.MockDB;
const { $, el, fmt, tile, badge, statusBadge, sectionHead, clubLink, eventRow, columnChart, downloadCsv } = UI;

const profile = Auth.currentProfile();
const main = $("#main");
const isAdmin = profile && (profile.user.role === "admin" || profile.user.role === "system_admin");
const ATTENDED = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="currentColor"/></svg>`;
const MISSED = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;

function section(title, aside) {
  const s = el("section", "container dash-section");
  s.append(sectionHead(title, aside));
  return s;
}

function tiles(...items) {
  const t = el("div", "tiles");
  t.append(...items);
  return t;
}

/** Plain data table. columns: [{ label, num?, render(row) -> Node|string }] */
function table(columns, rows, { caption } = {}) {
  const wrap = el("div", "table-wrap");
  const t = el("table", "data-table");
  if (caption) t.append(el("caption", "sr-only", caption));
  const head = el("tr");
  head.append(...columns.map((c) => el("th", c.num ? "num" : "", c.label)));
  const thead = el("thead");
  thead.append(head);
  const tbody = el("tbody");
  for (const row of rows) {
    const tr = el("tr");
    for (const c of columns) {
      const td = el("td", c.num ? "num" : "");
      const v = c.render(row);
      td.append(v instanceof Node ? v : document.createTextNode(v ?? ""));
      tr.append(td);
    }
    tbody.append(tr);
  }
  t.append(thead, tbody);
  wrap.append(t);
  return wrap;
}

function button(label, cls, onClick) {
  const b = el("button", `btn ${cls}`, label);
  b.type = "button";
  if (onClick) b.addEventListener("click", onClick);
  return b;
}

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

// ---------- Club leaders: analytics for one club ----------
function managedClubIds() {
  if (isAdmin) return db.clubs.map((c) => c.id);
  return db
    .membershipsFor(profile.user.id)
    .filter((m) => m.status === "active" && m.role !== "member")
    .map((m) => m.clubId);
}

function clubSection(clubId, { allowSwitch }) {
  const club = db.getClub(clubId);
  const role = isAdmin ? "advisor" : Auth.clubRole(profile.user.id, clubId);
  const canApprove = Auth.CLUB_ROLES.indexOf(role) >= Auth.CLUB_ROLES.indexOf("vp");
  const isTop = role === "president" || role === "advisor";
  const stats = db.clubStats(clubId);
  const wrap = el("div", "club-dash");

  let aside = null;
  if (allowSwitch) {
    const ids = managedClubIds();
    if (ids.length > 1 && !isAdmin) {
      aside = el("label", "club-switch");
      aside.append(el("span", "field-label", "Club"));
      const select = el("select", "input");
      for (const id of ids) {
        const opt = el("option", "", db.getClub(id).name);
        opt.value = id;
        opt.selected = id === clubId;
        select.append(opt);
      }
      select.addEventListener("change", () => {
        const next = clubSection(Number(select.value), { allowSwitch: true });
        wrap.replaceWith(next);
        history.replaceState(null, "", `?club=${select.value}`);
      });
      aside.append(select);
    }
  }

  const s = section(`Managing: ${club.name}`, aside);
  const meta = el("div", "club-meta");
  const yourRole = isAdmin ? "WSUSA oversight" : db.membershipsFor(profile.user.id).find((m) => m.clubId === clubId && m.status === "active" && m.role === role).roleLabel;
  meta.append(statusBadge(club), el("span", "muted-text", `Your role: ${yourRole}`));
  const actions = el("div", "dlg-actions");
  actions.append(
    button("Start QR check-in", "btn-primary", () => openCheckIn(club)),
    button("Export attendance (CSV)", "btn-secondary", () => exportAttendance(club)),
    button("View public page", "btn-neutral", () => UI.openClub(club)),
  );
  s.append(meta, actions);

  s.append(
    tiles(
      tile("Members", String(stats.members), stats.pending ? `${stats.pending} pending approval` : "Registered members"),
      tile("Active members", String(stats.activeMembers), "Last 31 days or last 2 events", "ok"),
      tile("Avg. attendance", fmt.pct(stats.attendanceRate), stats.avgAttendance === null ? "No events this semester" : `${stats.avgAttendance.toFixed(1)} per event`),
      tile("Retention", fmt.pct(stats.retention), "Came back from last semester"),
    ),
  );

  const perEvent = db.eventAttendance(clubId);
  if (perEvent.length) {
    s.append(
      columnChart({
        title: `Attendance by event, ${db.currentTerm()?.name ?? "this semester"}`,
        valueName: "checked in",
        data: perEvent.map(({ event, count }) => ({ label: fmt.date.format(event.start), tooltip: `${event.title} · ${fmt.date.format(event.start)}`, value: count })),
      }),
    );
  }

  // Attendance table: roster × last 8 events
  const matrix = db.attendanceMatrix(clubId, 8);
  const att = el("div", "subsection");
  att.append(el("h3", "h3-sub", "Attendance, last 8 events"));
  const LIMIT = 12;
  let showAll = false;
  const holder = el("div");
  const toggle = button("", "btn-neutral btn-sm");
  function drawMatrix() {
    const rows = showAll ? matrix.rows : matrix.rows.slice(0, LIMIT);
    holder.replaceChildren(
      table(
        [
          { label: "Member", render: (r) => r.user.name },
          { label: "Role", render: (r) => r.roleLabel },
          ...matrix.events.map((e, i) => ({
            label: fmt.date.format(e.start),
            num: true,
            render: (r) => {
              const mark = el("span", r.marks[i] ? "mark mark-yes" : "mark mark-no");
              mark.innerHTML = r.marks[i] ? ATTENDED : MISSED;
              mark.append(el("span", "sr-only", r.marks[i] ? "Attended" : "Missed"));
              return mark;
            },
          })),
          { label: "Status", render: (r) => badge(r.active ? "ok" : "muted", r.active ? "Active" : "Not active") },
        ],
        rows,
        { caption: `Attendance for ${club.name}` },
      ),
    );
    toggle.textContent = showAll ? "Show fewer" : `Show all ${matrix.rows.length} members`;
    toggle.hidden = matrix.rows.length <= LIMIT;
  }
  toggle.addEventListener("click", () => {
    showAll = !showAll;
    drawMatrix();
  });
  drawMatrix();
  att.append(holder, toggle);
  s.append(att);

  // Membership requests
  const pending = db.pendingMembers(clubId);
  const req = el("div", "subsection");
  req.append(el("h3", "h3-sub", `Membership requests (${pending.length})`));
  if (!pending.length) {
    req.append(el("p", "muted-text", club.gated ? "No requests waiting." : "This club doesn't require approval to join."));
  } else {
    if (!canApprove) req.append(el("p", "info-box", "Only the VP, president or faculty advisor can approve requests. You can see who's waiting."));
    req.append(
      table(
        [
          { label: "Student", render: (m) => m.user.name },
          { label: "Requested", render: (m) => fmt.date.format(m.start) },
          {
            label: "Decision",
            render: (m) => {
              const box = el("span", "row-actions");
              const yes = button("Approve", "btn-primary btn-sm", () => (box.textContent = "Approved (demo)"));
              const no = button("Decline", "btn-neutral btn-sm", () => (box.textContent = "Declined (demo)"));
              yes.disabled = no.disabled = !canApprove;
              box.append(yes, no);
              return box;
            },
          },
        ],
        pending,
        { caption: "Membership requests" },
      ),
    );
  }
  s.append(req);

  // Leadership and training
  const lead = el("div", "subsection");
  lead.append(el("h3", "h3-sub", "Leadership & training"));
  lead.append(
    table(
      [
        { label: "Name", render: (l) => l.user.name },
        { label: "Role", render: (l) => l.roleLabel },
        {
          label: "Officer training",
          render: (l) =>
            l.role === "advisor" ? el("span", "muted-text", "Not required") : l.trainingStatus === "pending" ? badge("warn", `Pending · due ${fmt.date.format(l.trainingDue)}`) : badge("ok", "Complete"),
        },
      ],
      db.clubLeaders(clubId),
      { caption: "Leadership" },
    ),
  );
  const handoff = button("Hand off the presidency", "btn-secondary", () => {
    handoff.textContent = "Hand-off started (demo)";
    handoff.disabled = true;
  });
  if (isTop) lead.append(handoff);
  else lead.append(el("p", "muted-text", "Only the president or faculty advisor can hand off the presidency."));
  s.append(lead);

  wrap.append(s);
  return wrap;
}

function exportAttendance(club) {
  const { events, rows } = db.attendanceMatrix(club.id, 50);
  const header = ["Member", "Email", "Role", "Active", ...events.map((e) => `${fmt.date.format(e.start)} ${e.title}`)];
  const body = rows.map((r) => [r.user.name, r.user.email, r.roleLabel, r.active ? "Yes" : "No", ...r.marks.map((m) => (m ? 1 : 0))]);
  downloadCsv(`${club.name.replace(/[^a-z0-9]+/gi, "-")}-attendance.csv`, [header, ...body]);
}

// Simulated live check-in: the QR stays the same for the event (rotating codes are on hold).
function openCheckIn(club) {
  const dlg = UI.makeDialog("checkin-dialog", "checkin-title");
  [...dlg.children].forEach((c) => c.classList.contains("dlg-close") || c.remove());
  const next = db.upcomingEvents({ clubId: club.id, limit: 1 })[0];
  const body = el("div", "dlg-body");
  const title = el("h2", "dlg-title", next ? next.title : "Club meeting");
  title.id = "checkin-title";
  body.append(el("p", "eyebrow", "Live check-in · demo"), title, el("p", "muted-text", next ? `${club.name} · ${fmt.when.format(next.start)} · ${next.building} ${next.room}` : club.name));

  const grid = el("div", "checkin-grid");
  const qr = el("div", "club-image qr-box");
  qr.setAttribute("role", "img");
  qr.setAttribute("aria-label", "QR code placeholder for this event");
  qr.innerHTML = `<svg aria-hidden="true" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2"/></svg>`;
  qr.append(el("span", "club-image-label", "QR code for this event"), el("span", "club-image-note", "Students scan it with their phone camera"));

  const live = el("div", "checkin-live");
  const count = el("span", "tile-value checkin-count", "0");
  live.append(el("span", "tile-label", "Checked in"), count);
  const list = el("ul", "checkin-list");
  live.append(list, el("p", "muted-text", "Signed in with WSU · one check-in per student · open only during the event. Remove anyone who shouldn't be counted."));
  grid.append(qr, live);
  body.append(grid);
  dlg.append(body);

  const arriving = db.attendanceMatrix(club.id, 8).rows.filter((r) => r.attended > 0);
  let i = 0;
  let n = 0;
  const timer = setInterval(() => {
    if (i >= arriving.length || !dlg.open) return clearInterval(timer);
    const r = arriving[i++];
    const li = el("li", "checkin-row");
    li.append(el("span", "person-name", r.user.name), el("span", "muted-text", fmt.time.format(new Date())));
    const remove = button("Remove", "btn-neutral btn-sm", () => {
      li.remove();
      count.textContent = String(--n);
    });
    li.append(remove);
    list.prepend(li);
    count.textContent = String(++n);
  }, 900);
  dlg.addEventListener("close", () => clearInterval(timer), { once: true });
  dlg.showModal();
}

// ---------- Advisor: clubs you advise ----------
function advisorSection() {
  const advised = db.membershipsFor(profile.user.id).filter((m) => m.role === "advisor");
  const s = section("Clubs you advise");
  s.append(
    table(
      [
        { label: "Club", render: (m) => clubLink(m.club) },
        { label: "Status", render: (m) => statusBadge(m.club) },
        { label: "Members", num: true, render: (m) => String(db.clubStats(m.clubId).members) },
        { label: "Active", num: true, render: (m) => String(db.clubStats(m.clubId).activeMembers) },
        { label: "Avg. attendance", num: true, render: (m) => fmt.pct(db.clubStats(m.clubId).attendanceRate) },
        { label: "Training pending", num: true, render: (m) => String(db.clubLeaders(m.clubId).filter((l) => l.trainingStatus === "pending").length) },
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

  return [s, att, allClubsSection()];
}

function allClubsSection() {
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
  if (profile.user.role === "system_admin") {
    can = Auth.platformCapabilities("system_admin");
  } else if (profile.user.role === "admin") {
    can = Auth.platformCapabilities("admin");
    locked = Auth.platformCapabilities("system_admin").filter((x) => !can.includes(x));
  } else {
    const roles = db.membershipsFor(profile.user.id).filter((m) => m.status === "active").map((m) => m.role);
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
  const requested = Number(new URLSearchParams(location.search).get("club"));
  const managed = managedClubIds();
  const role = profile.user.role;

  if (role === "admin" || role === "system_admin") {
    if (requested && managed.includes(requested)) parts.push(clubSection(requested, { allowSwitch: false }));
    parts.push(...adminSections());
    if (role === "system_admin") parts.push(settingsSection());
  } else if (role === "advisor") {
    parts.push(advisorSection());
    parts.push(clubSection(managed.includes(requested) ? requested : managed[0], { allowSwitch: true }));
  } else {
    if (managed.length) parts.push(clubSection(managed.includes(requested) ? requested : managed[0], { allowSwitch: true }));
    parts.push(...studentSection());
  }
  parts.push(permissionsSection());
  main.append(...parts);
}
