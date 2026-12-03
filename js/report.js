// Printable reports (report.html): the numbers that matter, laid out for "Save as PDF".
//   report.html?club=27        club activity report (club officers, advisors, WSUSA admins)
//   report.html?scope=university  university-wide report (WSUSA admins)
// Totals only: no individual student's attendance is listed.
const db = window.MockDB;
const { $, el, fmt, button, table } = UI;

const params = new URLSearchParams(location.search);
const profile = Auth.currentProfile();
const main = $("#main");
const isAdmin = Boolean(profile) && ["admin", "system_admin"].includes(profile.user.role);
const term = db.currentTerm();
const lastTerm = [...db.config.semesters].reverse().find((s) => s.end < db.now);
const pct = (n) => fmt.pct(n);
const ok = (pass) => (pass ? "Meets" : "Below");

function shell(kind, title, subtitle) {
  const page = el("article", "container report");
  const top = el("header", "report-head");
  top.append(el("p", "eyebrow", `WSUSA · ${kind}`), el("h1", "page-title", title), el("p", "hero-lede", subtitle));
  top.append(
    UI.definitionList([
      ["Reporting period", term ? `${term.name} (${fmt.date.format(term.start)} – ${fmt.date.format(db.now)})` : "Current"],
      ["Generated", `${fmt.longDate.format(new Date())}, ${fmt.time.format(new Date())}`],
      ["Prepared for", `${profile.user.name} · ${profile.roleLabel}`],
      ["Data", "Demo data: club names are real; activity is generated"],
    ]),
  );
  const tools = el("div", "dlg-actions no-print");
  tools.append(button("Save as PDF / Print", "btn-primary", () => window.print()), button("Back", "btn-neutral", () => history.back()));
  page.append(tools, top);
  return page;
}

function block(title, ...children) {
  const s = el("section", "report-block");
  s.append(el("h2", "h2-detail", title), ...children);
  return s;
}

function kpis(items) {
  const grid = el("div", "report-kpis");
  for (const [label, value, note] of items) {
    const k = el("div", "report-kpi");
    k.append(el("span", "tile-label", label), el("span", "tile-value", value));
    if (note) k.append(el("span", "tile-note", note));
    grid.append(k);
  }
  return grid;
}

function signatures(lines) {
  const box = el("div", "report-sign");
  for (const l of lines) {
    const row = el("div", "sign-row");
    row.append(el("span", "sign-line"), el("span", "tile-note", l));
    box.append(row);
  }
  return box;
}

// ---------- Club activity report ----------
function clubReport(club) {
  const stats = db.clubStats(club.id);
  const status = db.clubStatus(club.id);
  const clubEvents = db.events.filter((e) => e.clubId === club.id && e.start <= db.now);
  const lastTermEvents = lastTerm ? clubEvents.filter((e) => e.start >= lastTerm.start && e.start <= lastTerm.end).length : 0;
  const perEvent = db.eventAttendance(club.id);
  const totalCheckIns = perEvent.reduce((n, e) => n + e.count, 0);
  const leaders = db.clubLeaders(club.id);
  const pending = leaders.filter((l) => l.trainingStatus === "pending");
  const history = db.roleHistory(club.id).filter((m) => m.status === "alumni");
  const advisor = leaders.find((l) => l.role === "advisor");

  const page = shell("Club activity report", club.name, `${club.category} · ${club.type} · ${club.college} · Advisor: ${advisor ? advisor.user.name : "[none assigned]"}`);

  page.append(
    block(
      "Status",
      el("p", "report-status", `${status.label}${status.detail ? ` · ${status.detail}` : ""}`),
      table(
        [
          { label: "Rule", render: (r) => r[0] },
          { label: "Required", render: (r) => r[1] },
          { label: "This club", num: true, render: (r) => r[2] },
          { label: "Result", render: (r) => r[3] },
        ],
        status.status === "pilot"
          ? [["Pilot period", "New clubs are active through their first full semester", status.detail, "In pilot period"]]
          : [
              ["Events held last semester", `${db.config.clubMinEvents} or more`, String(lastTermEvents), ok(lastTermEvents >= db.config.clubMinEvents)],
              ["Registered members", `${db.config.clubMinMembers} or more`, String(stats.members), ok(stats.members >= db.config.clubMinMembers)],
            ],
        { caption: "Active status rules" },
      ),
    ),
    block(
      `Engagement · ${term?.name ?? ""}`,
      kpis([
        ["Registered members", String(stats.members), stats.pending ? `${stats.pending} pending approval` : null],
        ["Active members", String(stats.activeMembers), stats.members ? `${pct(stats.activeMembers / stats.members)} of members` : null],
        ["Events held", String(stats.eventsThisTerm), "This semester, so far"],
        ["Total check-ins", fmt.num(totalCheckIns), "This semester"],
        ["Average attendance", stats.avgAttendance === null ? "—" : stats.avgAttendance.toFixed(1), `${pct(stats.attendanceRate)} of members per event`],
        ["Retention", pct(stats.retention), "Attended last semester and again this one"],
        ["Rating", stats.rating === null ? "—" : `${stats.rating.toFixed(1)} / 5`, `${stats.reviewCount} reviews`],
      ]),
    ),
    block(
      "Attendance by event",
      perEvent.length
        ? table(
            [
              { label: "Date", render: (r) => fmt.date.format(r.event.start) },
              { label: "Event", render: (r) => r.event.title },
              { label: "Location", render: (r) => `${r.event.building} ${r.event.room}` },
              { label: "Checked in", num: true, render: (r) => String(r.count) },
              { label: "% of members", num: true, render: (r) => (stats.members ? pct(r.count / stats.members) : "—") },
            ],
            perEvent,
            { caption: "Attendance by event this semester" },
          )
        : el("p", "muted-text", "No events held this semester."),
    ),
    block(
      "Leadership & officer training",
      table(
        [
          { label: "Name", render: (l) => l.user.name },
          { label: "Role", render: (l) => l.roleLabel },
          { label: "Training", render: (l) => (l.role === "advisor" ? "Not required" : l.trainingStatus === "pending" ? `Pending · due ${fmt.date.format(l.trainingDue)}` : "Complete") },
        ],
        leaders,
        { caption: "Leadership" },
      ),
      el("p", "muted-text", pending.length ? `${pending.length} officer${pending.length === 1 ? "" : "s"} must finish training.` : "All officers have completed training."),
      history.length ? el("p", "muted-text", `Past leaders: ${history.map((h) => `${h.user.name} (${h.roleLabel}, until ${fmt.date.format(h.end)})`).join("; ")}`) : el("span"),
    ),
    block("Review", signatures(["Faculty advisor signature and date", "WSUSA reviewer signature and date"])),
  );
  return page;
}

// ---------- University-wide report ----------
function universityReport() {
  const o = db.overview();
  const statuses = db.clubs.map((c) => ({ club: c, status: db.clubStatus(c.id).status, stats: db.clubStats(c.id) }));
  const inactive = statuses.filter((r) => r.status === "inactive");
  const small = statuses.filter((r) => r.status !== "inactive" && r.stats.members < db.config.clubMinMembers);
  const top = [...statuses].sort((a, b) => b.stats.activeMembers - a.stats.activeMembers).slice(0, 10);
  const training = db.trainingPending();
  const weeks = db.weeklyCheckIns();
  const page = shell("University report", "Clubs & Organizations", "Engagement and club status across Weber State.");
  page.append(
    block(
      `Summary · ${o.term}`,
      kpis([
        ["Registered clubs", String(db.clubs.length), null],
        ["Active", String(o.active), "2+ events last semester and 8+ members"],
        ["In pilot period", String(o.pilot), "New clubs"],
        ["Inactive", String(o.inactive), "Below the activity rules"],
        ["Check-ins", fmt.num(o.checkIns), "This semester"],
        ["Students checking in", fmt.num(o.students), "At least one event"],
        ["Officer training pending", String(training.length), "Across all clubs"],
        ["Possible duplicates", String(db.possibleDuplicates().length), "Pairs to review"],
      ]),
    ),
    block(
      "Check-ins per week",
      table(
        [
          { label: "Week of", render: (w) => fmt.date.format(w.weekStart) },
          { label: "Check-ins", num: true, render: (w) => fmt.num(w.count) },
        ],
        weeks,
        { caption: "Check-ins per week" },
      ),
    ),
    block(
      "Most active clubs",
      table(
        [
          { label: "Club", render: (r) => r.club.name },
          { label: "Active members", num: true, render: (r) => String(r.stats.activeMembers) },
          { label: "Members", num: true, render: (r) => String(r.stats.members) },
          { label: "Avg. attendance", num: true, render: (r) => pct(r.stats.attendanceRate) },
          { label: "Retention", num: true, render: (r) => pct(r.stats.retention) },
        ],
        top,
        { caption: "Top 10 clubs by active members" },
      ),
    ),
    block(`Inactive clubs (${inactive.length})`, el("p", "report-list", inactive.map((r) => r.club.name).join("; ") || "None.")),
    block(`Active clubs under ${db.config.clubMinMembers} members (${small.length})`, el("p", "report-list", small.map((r) => `${r.club.name} (${r.stats.members})`).join("; ") || "None.")),
    block("Review", signatures(["WSUSA reviewer signature and date"])),
  );
  return page;
}

function denied(text) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(el("p", "eyebrow", "Report"), el("h1", "page-title", "This report isn't available"), el("p", "hero-lede", text));
  if (!profile) inner.append(button("Choose a demo profile", "btn-primary btn-lg align-start", () => UI.openSignIn({ returnTo: location.href })));
  b.append(inner);
  main.append(b);
}

UI.renderChrome("dashboard");
const club = db.getClub(Number(params.get("club")));
if (!profile) denied("Sign in to see reports.");
else if (params.get("scope") === "university") isAdmin ? main.append(universityReport()) : denied("University reports are for WSUSA administrators.");
else if (!club) denied("Pick a club report from your Officer Hub or dashboard.");
else if (Auth.canUseOfficerHub(profile.user, club.id) || Auth.canViewClubReports(profile.user)) {
  document.title = `${club.name} report · Weber State Clubs`;
  main.append(clubReport(club));
} else denied("Club reports are for that club's officers, faculty advisors and WSUSA.");
