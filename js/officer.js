// Officer Hub: everything a club leader needs for one club. Admins can open any club here.
// Google Calendar, Drive and Chat sections are demo screens: nothing is sent to Google.
const db = window.MockDB;
const { $, el, fmt, tile, badge, statusBadge, eventRow, columnChart, downloadCsv, section, tiles, button, table } = UI;

const profile = Auth.currentProfile();
const main = $("#main");
const isAdmin = Boolean(profile) && (profile.user.role === "admin" || profile.user.role === "system_admin");
const ATTENDED = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="currentColor"/></svg>`;
const MISSED = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
const DRIVE_URL = /^https:\/\/(docs|drive)\.google\.com\//;

function managedClubIds() {
  if (!profile) return [];
  return isAdmin ? db.clubs.map((c) => c.id) : Auth.ledClubIds(profile.user.id);
}

function field(label, control, note) {
  const f = el("label", "field");
  f.append(el("span", "field-label", label), control);
  if (note) f.append(el("span", "tile-note", note));
  return f;
}

function input(type, attrs = {}) {
  const i = el("input", "input");
  i.type = type;
  Object.assign(i, attrs);
  return i;
}

function select(options, attrs = {}) {
  const s = el("select", "input");
  for (const [value, label] of options) {
    const o = el("option", "", label);
    o.value = value;
    s.append(o);
  }
  Object.assign(s, attrs);
  return s;
}

function formError(form) {
  const msg = el("p", "form-error");
  msg.setAttribute("role", "alert");
  msg.hidden = true;
  form.append(msg);
  return (text) => {
    msg.textContent = text || "";
    msg.hidden = !text;
  };
}

function demoNote(text) {
  return el("p", "info-box", text);
}

// ---------- Page band with club switcher ----------
function band(club, roleLabel) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(el("p", "eyebrow", "Officer Hub"), el("h1", "page-title", club.name));
  const meta = el("div", "club-meta");
  meta.append(statusBadge(club), el("span", "muted-text", `Your role: ${roleLabel}`));
  inner.append(meta);

  const ids = managedClubIds();
  if (ids.length > 1) {
    const s = select(
      ids.map((id) => [id, db.getClub(id).name]).sort((a, b) => a[1].localeCompare(b[1])),
      { id: "club-switch" },
    );
    s.value = String(club.id);
    s.addEventListener("change", () => (location.search = `?club=${s.value}`));
    const wrap = el("label", "club-switch");
    wrap.append(el("span", "field-label", isAdmin ? "Any club" : "Your clubs"), s);
    inner.append(wrap);
  }

  const actions = el("div", "dlg-actions no-print");
  actions.append(
    button("Start QR check-in", "btn-primary", () => openCheckIn(club)),
    button("Export attendance (CSV)", "btn-secondary", () => exportAttendance(club)),
    button("Download report (PDF)", "btn-secondary", () => window.print()),
    button("View public page", "btn-neutral", () => UI.openClub(club)),
  );
  inner.append(actions);
  b.append(inner);
  return b;
}

function jumpNav() {
  const nav = el("nav", "container hub-nav no-print");
  nav.setAttribute("aria-label", "Officer Hub sections");
  for (const [id, label] of [
    ["overview", "Overview"],
    ["events", "Events & calendar"],
    ["members", "Members"],
    ["leadership", "Leadership"],
    ["files", "Club files"],
    ["announcements", "Announcements"],
  ]) {
    const a = el("a", "", label);
    a.href = `#${id}`;
    nav.append(a);
  }
  return nav;
}

// ---------- Overview ----------
function overviewSection(club) {
  const stats = db.clubStats(club.id);
  const s = section("Overview");
  s.id = "overview";
  s.append(
    tiles(
      tile("Members", String(stats.members), stats.pending ? `${stats.pending} pending approval` : "Registered members"),
      tile("Active members", String(stats.activeMembers), "Last 31 days or last 2 events", "ok"),
      tile("Avg. attendance", fmt.pct(stats.attendanceRate), stats.avgAttendance === null ? "No events this semester" : `${stats.avgAttendance.toFixed(1)} per event`),
      tile("Retention", fmt.pct(stats.retention), "Came back from last semester"),
    ),
  );
  const perEvent = db.eventAttendance(club.id);
  if (perEvent.length) {
    s.append(
      columnChart({
        title: `Attendance by event, ${db.currentTerm()?.name ?? "this semester"}`,
        valueName: "checked in",
        data: perEvent.map(({ event, count }) => ({ label: fmt.date.format(event.start), tooltip: `${event.title} · ${fmt.date.format(event.start)}`, value: count })),
      }),
    );
  }
  return s;
}

// ---------- Events & Google Calendar (demo) ----------
function eventsSection(club) {
  const s = section("Events & Google Calendar");
  s.id = "events";
  s.append(demoNote("Demo: in the live site, events you publish here sync to the club's Google Calendar, and members who subscribed see them automatically."));

  const status = el("div", "tile tile-ok");
  status.append(el("span", "tile-label", "Club calendar"), badge("ok", "Connected to Google Calendar (demo)"), el("span", "tile-note", "Calendar ID: [club calendar ID] · Members subscribe from the club page"));
  s.append(status);

  const upcoming = db.upcomingEvents({ clubId: club.id, limit: 4 });
  const sub = el("div", "subsection");
  sub.append(el("h3", "h3-sub", "Scheduled"));
  const list = el("ul", "event-list");
  const published = Store.get(`events:${club.id}`, []);
  const drawList = () => {
    const mine = published.map((p) => {
      const li = el("li", "event");
      const start = new Date(p.start);
      const date = el("div", "event-date");
      date.append(el("div", "event-month", fmt.month.format(start)), el("div", "event-day", fmt.day.format(start)));
      const info = el("div", "event-info");
      info.append(el("span", "event-title", p.title), el("span", "event-meta", `${fmt.when.format(start)} · ${p.location}${p.repeat !== "none" ? ` · Repeats ${p.repeat}` : ""}`));
      li.append(date, info, badge("ok", "Published to Google Calendar (demo)"));
      return li;
    });
    list.replaceChildren(...mine, ...upcoming.map((ev) => eventRow(ev, { showClub: false, calendar: true })));
    if (!list.children.length) list.append(el("li", "event-empty", "No events scheduled yet."));
  };
  drawList();
  sub.append(list);
  s.append(sub);

  const form = el("form", "hub-form");
  form.noValidate = true;
  const title = input("text", { required: true, maxLength: 80 });
  const date = input("date", { required: true });
  const time = input("time", { required: true, value: "18:00" });
  const location = input("text", { required: true, placeholder: "Building and room" });
  const repeat = select([["none", "Does not repeat"], ["weekly", "weekly"], ["every other week", "every other week"]]);
  const grid = el("div", "form-grid");
  grid.append(field("Event title", title), field("Date", date), field("Start time", time), field("Location", location), field("Repeats", repeat));
  form.append(el("h3", "h3-sub", "New event"), grid);
  const showError = formError(form);
  form.append(button("Publish to club calendar", "btn-primary"));
  form.lastChild.type = "submit";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const start = new Date(`${date.value}T${time.value || "00:00"}`);
    if (!title.value.trim()) return showError("Give the event a title.");
    if (!date.value || Number.isNaN(start.getTime())) return showError("Pick a date and start time.");
    if (start < db.now) return showError("That date has already passed. Pick a future date.");
    if (!location.value.trim()) return showError("Add a location so members can find it.");
    showError("");
    published.unshift({ title: title.value.trim(), start: start.toISOString(), location: location.value.trim(), repeat: repeat.value });
    Store.set(`events:${club.id}`, published);
    form.reset();
    time.value = "18:00";
    drawList();
  });
  s.append(form);
  return s;
}

// ---------- Members: attendance roster + requests ----------
function membersSection(club, role) {
  const canApprove = Auth.CLUB_ROLES.indexOf(role) >= Auth.CLUB_ROLES.indexOf("vp");
  const s = section("Members & attendance");
  s.id = "members";

  const matrix = db.attendanceMatrix(club.id, 8);
  const att = el("div", "subsection");
  att.append(el("h3", "h3-sub", "Attendance, last 8 events"));
  const LIMIT = 12;
  let showAll = false;
  const holder = el("div", "full-width");
  const toggle = button("", "btn-neutral btn-sm no-print");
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

  const pending = db.pendingMembers(club.id);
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
            render: () => {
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
  return s;
}

// ---------- Leadership & training ----------
function leadershipSection(club, role) {
  const isTop = role === "president" || role === "advisor";
  const s = section("Leadership & training");
  s.id = "leadership";
  s.append(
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
      db.clubLeaders(club.id),
      { caption: "Leadership" },
    ),
  );
  if (isTop) {
    const handoff = button("Hand off the presidency", "btn-secondary no-print", () => {
      handoff.textContent = "Hand-off started (demo)";
      handoff.disabled = true;
    });
    s.append(handoff);
  } else {
    s.append(el("p", "muted-text", "Only the president or faculty advisor can hand off the presidency."));
  }
  return s;
}

// ---------- Club files: Google Drive (demo) ----------
function filesSection(club) {
  const s = section("Club files · Google Drive");
  s.id = "files";
  s.append(demoNote("Demo: files stay in the club's Google Drive; the platform only stores the link. In the live site you'll pick files with Google's file picker instead of pasting links."));
  const holder = el("div", "full-width");
  const draw = () => {
    const added = Store.get(`docs:${club.id}`, []);
    holder.replaceChildren(
      table(
        [
          {
            label: "File",
            render: (f) => {
              if (!f.url) return f.title;
              const a = el("a", "", f.title);
              a.href = f.url;
              a.target = "_blank";
              a.rel = "noopener";
              return a;
            },
          },
          { label: "Type", render: (f) => f.kind },
          { label: "Link", render: (f) => (f.url ? "Google Drive" : el("span", "muted-text", "[Drive link]")) },
          {
            label: "",
            render: (f) => {
              const i = added.indexOf(added.find((x) => x.url === f.url && x.title === f.title));
              if (i < 0) return "";
              return button("Remove", "btn-neutral btn-sm no-print", () => {
                added.splice(i, 1);
                Store.set(`docs:${club.id}`, added);
                draw();
              });
            },
          },
        ],
        UI.clubFiles(club.id),
        { caption: "Club files" },
      ),
    );
  };
  draw();
  s.append(holder);

  const form = el("form", "hub-form no-print");
  form.noValidate = true;
  const name = input("text", { required: true, maxLength: 80, placeholder: "e.g. Spring officer elections" });
  const url = input("url", { required: true, placeholder: "https://docs.google.com/…" });
  const kind = select([["Google Doc", "Google Doc"], ["Google Sheet", "Google Sheet"], ["Google Slides", "Google Slides"], ["Drive folder", "Drive folder"], ["PDF in Drive", "PDF in Drive"]]);
  const grid = el("div", "form-grid");
  grid.append(field("File name", name), field("Google Drive link", url, "Must start with https://docs.google.com or https://drive.google.com"), field("Type", kind));
  form.append(el("h3", "h3-sub", "Link a Drive file"), grid);
  const showError = formError(form);
  const submit = button("Add file", "btn-primary");
  submit.type = "submit";
  form.append(submit);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!name.value.trim()) return showError("Give the file a name members will recognize.");
    if (!DRIVE_URL.test(url.value.trim())) return showError("That isn't a Google Drive link. Copy the link from Drive's Share button.");
    showError("");
    const added = Store.get(`docs:${club.id}`, []);
    added.push({ title: name.value.trim(), url: url.value.trim(), kind: kind.value });
    Store.set(`docs:${club.id}`, added);
    form.reset();
    draw();
  });
  s.append(form);
  return s;
}

// ---------- Announcements: Google Chat (demo) ----------
function announcementsSection(club) {
  const s = section("Announcements · Google Chat");
  s.id = "announcements";
  s.append(demoNote("Demo: in the live site, announcements post to the club's Google Chat space through our server, so the space's private webhook link is never exposed in the browser."));
  const next = db.upcomingEvents({ clubId: club.id, limit: 1 })[0];

  const layout = el("div", "chat-layout");
  const form = el("form", "hub-form chat-form no-print");
  form.noValidate = true;
  const space = select([["club", `${club.name} · Club space`], ["leaders", `${club.name} · Officers only`]]);
  const message = el("textarea", "input textarea");
  message.rows = 5;
  message.maxLength = 1000;
  message.placeholder = "Reminder: general meeting this week…";
  const attach = el("label", "check");
  const attachBox = input("checkbox");
  attachBox.checked = Boolean(next);
  attachBox.disabled = !next;
  attach.append(attachBox, next ? `Attach next event (${fmt.date.format(next.start)})` : "No upcoming event to attach");
  form.append(field("Send to", space), field("Message", message, "Up to 1,000 characters"), attach);
  const showError = formError(form);
  const send = button("Send to Google Chat", "btn-primary");
  send.type = "submit";
  form.append(send);

  const preview = el("div", "chat-preview");
  preview.setAttribute("aria-live", "polite");
  const drawPreview = () => {
    const card = el("div", "chat-card");
    card.append(el("span", "chat-sender", "WSU Clubs · " + club.name), el("p", "chat-text", message.value.trim() || "Your message preview appears here."));
    if (attachBox.checked && next) {
      const ev = el("div", "chat-event");
      ev.append(el("strong", "", next.title), el("span", "muted-text", `${fmt.when.format(next.start)} · ${next.building} ${next.room}`));
      card.append(ev);
    }
    preview.replaceChildren(el("span", "tile-label", "Preview"), card);
  };
  message.addEventListener("input", drawPreview);
  attachBox.addEventListener("change", drawPreview);
  drawPreview();
  layout.append(form, preview);
  s.append(layout);

  const sentWrap = el("div", "subsection");
  const draw = () => {
    const sent = Store.get(`chat:${club.id}`, []);
    sentWrap.replaceChildren(el("h3", "h3-sub", `Sent (${sent.length})`));
    if (!sent.length) sentWrap.append(el("p", "muted-text", "Nothing sent yet."));
    else
      sentWrap.append(
        table(
          [
            { label: "Sent", render: (m) => fmt.when.format(new Date(m.at)) },
            { label: "Space", render: (m) => m.space },
            { label: "Message", render: (m) => m.text },
            { label: "Status", render: () => badge("ok", "Delivered (demo)") },
          ],
          sent,
          { caption: "Sent announcements" },
        ),
      );
  };
  draw();
  s.append(sentWrap);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!message.value.trim()) return showError("Write a message first.");
    showError("");
    const sent = Store.get(`chat:${club.id}`, []);
    sent.unshift({ at: new Date().toISOString(), space: space.options[space.selectedIndex].text, text: message.value.trim() });
    Store.set(`chat:${club.id}`, sent);
    message.value = "";
    drawPreview();
    draw();
  });
  return s;
}

// ---------- Check-in and export (shared with the band buttons) ----------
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

// ---------- Compose ----------
UI.renderChrome("officer");

function emptyState(title, text, withSignIn) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(el("p", "eyebrow", "Officer Hub"), el("h1", "page-title", title), el("p", "hero-lede", text));
  if (withSignIn) inner.append(button("Choose a demo profile", "btn-primary btn-lg align-start", UI.openSignIn));
  b.append(inner);
  main.append(b);
}

const ids = managedClubIds();
if (!profile) {
  emptyState("Sign in to run your club", "The Officer Hub is for club officers, presidents and faculty advisors.", true);
} else if (!ids.length) {
  emptyState("You don't lead a club yet", "Officers, presidents and faculty advisors see their club tools here. Ask your club president to add you as an officer, or start a club of your own.", false);
} else {
  const requested = Number(new URLSearchParams(location.search).get("club"));
  const clubId = ids.includes(requested) ? requested : ids[0];
  const club = db.getClub(clubId);
  const role = isAdmin ? "advisor" : Auth.clubRole(profile.user.id, clubId);
  const roleLabel = isAdmin ? "WSUSA oversight" : db.membershipsFor(profile.user.id).find((m) => m.clubId === clubId && m.status === "active" && m.role === role).roleLabel;
  document.title = `${club.name} · Officer Hub`;
  main.append(band(club, roleLabel), jumpNav(), overviewSection(club), eventsSection(club), membersSection(club, role), leadershipSection(club, role), filesSection(club), announcementsSection(club));
}
