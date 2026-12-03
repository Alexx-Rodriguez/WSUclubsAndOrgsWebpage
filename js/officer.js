// Officer Hub: everything a student leader (officer, VP, president) needs to run their club.
// Advisors and WSUSA admins don't use the hub; they get view-only club reports on their dashboards.
// Google Calendar, Drive and Chat sections are demo screens: nothing is sent to Google.
const db = window.MockDB;
const { $, el, fmt, badge, statusBadge, eventRow, section, button, table } = UI;

const profile = Auth.currentProfile();
const main = $("#main");
const DRIVE_URL = /^https:\/\/(docs|drive)\.google\.com\//;

function managedClubIds() {
  return profile ? Auth.ledClubIds(profile.user.id) : [];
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
    wrap.append(el("span", "field-label", "Your clubs"), s);
    inner.append(wrap);
  }

  const actions = el("div", "dlg-actions no-print");
  actions.append(
    button("Start QR check-in", "btn-primary", () => openCheckIn(club)),
    button("Export attendance (CSV)", "btn-secondary", () => ClubReport.exportAttendance(club)),
    button("Download report (PDF)", "btn-secondary", () => window.open(`report.html?club=${club.id}`, "_blank", "noopener")),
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
    ["profile", "Club profile"],
    ["forms", "WSUSA forms"],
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
  const s = section("Overview");
  s.id = "overview";
  s.append(...ClubReport.overview(club));
  return s;
}

// ---------- Club profile completeness ----------
const EMAIL_OK = /^[^\s@]+@(mail\.)?weber\.edu$/i;

function profileChecks(club) {
  const edits = Store.get(`profile:${club.id}`, {});
  const info = UI.clubProfile(club);
  const docs = UI.clubFiles(club.id);
  return [
    ["Description", Boolean(info.description)],
    ["Club photo", Boolean(edits.image || club.imageUrl)],
    ["Meeting time", Boolean(info.meeting || db.upcomingEvents({ clubId: club.id, limit: 1 }).length)],
    ["Contact email", Boolean(info.email)],
    ["Constitution linked", docs.some((d) => d.url && /constitution/i.test(d.title)) || Boolean(edits.constitution)],
    ["Social links", Object.values(info.social).some(Boolean)],
    ["At least 2 officers", db.clubLeaders(club.id).filter((l) => l.role !== "advisor").length >= 2],
  ];
}

function profileSection(club, role) {
  const canEdit = Auth.CLUB_ROLES.indexOf(role) >= Auth.CLUB_ROLES.indexOf("vp");
  const s = section("Club profile");
  s.id = "profile";
  const body = el("div", "report-body");
  s.append(body);
  function draw() {
    const checks = profileChecks(club);
    const done = checks.filter(([, ok]) => ok).length;
    const pct = Math.round((done / checks.length) * 100);
    const meter = el("div", "complete-meter");
    meter.setAttribute("role", "progressbar");
    meter.setAttribute("aria-valuenow", String(pct));
    meter.setAttribute("aria-valuemin", "0");
    meter.setAttribute("aria-valuemax", "100");
    meter.setAttribute("aria-label", "Club page completeness");
    const fill = el("span", "overlap-fill");
    fill.style.width = `${Math.max(2, pct)}%`;
    meter.append(fill);
    const list = el("ul", "perm-list");
    list.append(...checks.map(([label, ok]) => {
      const li = el("li");
      li.append(badge(ok ? "ok" : "muted", ok ? `${label}: done` : `${label}: missing`));
      return li;
    }));
    const head = el("p", "results-count", `Your club page is ${pct}% complete`);
    const parts = [head, meter, el("p", "muted-text", pct === 100 ? "Nice: students see a complete club page." : "Complete pages get more members. Fill in what's missing below."), list];
    if (canEdit) parts.push(editForm());
    else parts.push(el("p", "info-box", "The VP, president or faculty advisor can edit the club profile."));
    body.replaceChildren(...parts);
  }
  function editForm() {
    const edits = Store.get(`profile:${club.id}`, {});
    const info = UI.clubProfile(club);
    const form = el("form", "hub-form");
    form.noValidate = true;
    const desc = el("textarea", "input textarea");
    desc.rows = 4;
    desc.maxLength = 1200;
    desc.value = info.description || "";
    const meeting = input("text", { value: edits.meeting || "", placeholder: "e.g. Tuesdays · 6:00 PM · Shepherd Union 404" });
    const email = input("email", { value: edits.email || "", placeholder: "club@mail.weber.edu" });
    const photo = input("file", { accept: "image/png,image/jpeg,image/webp" });
    const grid = el("div", "form-grid");
    grid.append(field("Meeting time", meeting, "Leave empty to use your calendar"), field("Contact email", email, "A WSU address"), field("Club photo", photo, "JPG or PNG, up to 400 KB (demo: stays in this browser)"));
    const showError = (msg) => {
      err.textContent = msg;
      err.hidden = !msg;
    };
    const err = el("p", "form-error");
    err.hidden = true;
    photo.addEventListener("change", () => {
      const f = photo.files[0];
      if (!f) return;
      if (f.size > 400 * 1024) return showError("That photo is over 400 KB. Choose a smaller image.");
      const reader = new FileReader();
      reader.onload = () => {
        Store.set(`profile:${club.id}`, { ...Store.get(`profile:${club.id}`, {}), image: reader.result });
        showError("");
        draw();
      };
      reader.readAsDataURL(f);
    });
    // Social links: each must be a real link for that site
    const SOCIAL_RULES = {
      instagram: [/^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?$/i, "https://instagram.com/yourclub"],
      tiktok: [/^https:\/\/(www\.)?tiktok\.com\/@[\w.]+\/?$/i, "https://tiktok.com/@yourclub"],
      discord: [/^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+\/?$/i, "https://discord.gg/invitecode"],
      website: [/^https:\/\/[^\s]+\.[^\s]+$/i, "https://yourclub.org"],
    };
    const socialInputs = {};
    const sGrid = el("div", "form-grid");
    for (const s of UI.SOCIAL) {
      socialInputs[s.key] = input("url", { value: info.social[s.key] || "", placeholder: SOCIAL_RULES[s.key][1] });
      sGrid.append(field(s.label, socialInputs[s.key]));
    }
    const saveBtn = button("Save profile", "btn-primary");
    saveBtn.type = "submit";
    form.append(el("h3", "h3-sub", "Edit club profile"), field("Description", desc, "What students see first on your club page"), grid, el("h4", "field-label", "Social media"), sGrid, err, saveBtn);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (email.value.trim() && !EMAIL_OK.test(email.value.trim())) return showError("Use a WSU email address (@weber.edu or @mail.weber.edu).");
      const social = {};
      for (const s of UI.SOCIAL) {
        const v = socialInputs[s.key].value.trim();
        if (v && !SOCIAL_RULES[s.key][0].test(v)) return showError(`That ${s.label} link doesn't look right. Use the format ${SOCIAL_RULES[s.key][1]}.`);
        if (v) social[s.key] = v;
      }
      Store.set(`profile:${club.id}`, { ...Store.get(`profile:${club.id}`, {}), description: desc.value.trim(), meeting: meeting.value.trim(), email: email.value.trim(), social });
      draw();
    });
    return form;
  }
  draw();
  return s;
}

// ---------- WSUSA officer forms (the president submits) ----------
function fileLink(file, label) {
  if (!file?.dataUrl) return el("span", "muted-text", file ? `${file.name || file.fileName} (kept as name only in this demo)` : "");
  const a = el("a", "side-link", label || file.name || file.fileName);
  a.href = file.dataUrl;
  a.download = file.name || file.fileName;
  return a;
}

function formsSection(club, role) {
  const s = section("WSUSA forms");
  s.id = "forms";
  const isPresident = role === "president";
  const body = el("div", "report-body");
  s.append(body);
  function draw() {
    const statuses = Forms.statusFor(club.id);
    const done = Object.values(statuses).filter((r) => r.status === "accepted").length;
    const intro = el("p", "muted-text", isPresident ? `WSUSA requires these forms from every club president. ${done} of ${Forms.list().length} accepted.` : `Your president submits these forms to WSUSA. ${done} of ${Forms.list().length} accepted.`);
    const cards = Forms.list().map((f) => {
      const rec = statuses[f.id];
      const st = Forms.STATUS[rec.status];
      const card = el("article", "form-card");
      card.append(el("strong", "form-title", f.title), el("span", "tile-note", `${f.description} · Due ${f.due}`), UI.badge(st.tone, st.label));
      const blank = el("p", "tile-note");
      if (f.template) blank.append("Blank form: ", fileLink(f.template, `Download ${f.template.name}`));
      else blank.append("Blank form: WSUSA hasn't uploaded it yet.");
      card.append(blank);
      if (rec.fileName) card.append(el("p", "tile-note", `Submitted ${rec.at ? fmt.date.format(new Date(rec.at)) : ""}${rec.by ? ` by ${rec.by}` : ""}: ${rec.fileName}`));
      if (rec.status === "rejected" && rec.note) card.append(el("p", "warn-banner", `WSUSA: ${rec.note}`));
      if (isPresident && rec.status !== "accepted" && rec.status !== "submitted") {
        const file = el("input");
        file.type = "file";
        file.id = `upload-${f.id}`;
        file.accept = ".pdf,.doc,.docx,.png,.jpg,.jpeg";
        const label = el("label", "field");
        label.htmlFor = file.id;
        label.append(el("span", "field-label", rec.status === "rejected" ? "Upload a corrected form" : "Upload your completed form"), file, el("span", "tile-note", "PDF, Word or a photo, up to 10 MB"));
        const err = el("p", "form-error");
        err.hidden = true;
        const send = button("Submit to WSUSA", "btn-primary btn-sm align-start", async () => {
          const chosen = file.files[0];
          if (!chosen) return Object.assign(err, { textContent: "Choose a file first.", hidden: false });
          if (chosen.size > 10 * 1024 * 1024) return Object.assign(err, { textContent: "That file is over 10 MB.", hidden: false });
          send.disabled = true;
          await Forms.submit(club.id, f.id, chosen, profile.user);
          draw();
        });
        card.append(label, err, send);
      } else if (!isPresident && rec.status !== "accepted") {
        card.append(el("p", "muted-text", "Only the club president can submit this form."));
      }
      return card;
    });
    const grid = el("div", "form-grid-cards");
    grid.append(...cards);
    body.replaceChildren(intro, grid, el("p", "muted-text", "Demo: files stay in this browser. Files over 500 KB keep only their name and size."));
  }
  draw();
  return s;
}

// ---------- Events & Google Calendar (demo) ----------
function eventsSection(club) {
  const s = section("Events & Google Calendar");
  s.id = "events";
  const calendarId = Google.config.clubCalendars?.[club.id];
  const liveCal = Google.isLive() && Boolean(calendarId);
  if (!liveCal) s.append(demoNote("Demo: once Google is set up (see README), events you publish here go straight to the club's Google Calendar, and members who subscribed see them automatically."));

  const status = el("div", liveCal ? "tile tile-ok" : "tile");
  status.append(
    el("span", "tile-label", "Club calendar"),
    liveCal ? badge("ok", "Connected to Google Calendar") : badge("muted", "Not connected yet (demo)"),
    el("span", "tile-note", `Calendar ID: ${calendarId || "[club calendar ID]"} · Members subscribe from the club page`),
  );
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
      li.append(date, info, badge("ok", p.live ? "Published to Google Calendar" : "Published (demo)"));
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
    const ev = { title: title.value.trim(), start, end: new Date(start.getTime() + 60 * 60 * 1000), location: location.value.trim(), repeat: repeat.value };
    // Confirm what will be written, and where, before anything goes to Google.
    form.querySelector(".confirm-box")?.remove();
    const box = el("div", "confirm-box");
    box.append(
      UI.definitionList([
        ["Event", ev.title],
        ["When", `${fmt.longDate.format(ev.start)}, ${fmt.time.format(ev.start)}${ev.repeat !== "none" ? ` · repeats ${ev.repeat}` : ""}`],
        ["Where", ev.location],
        ["Calendar", liveCal ? `${club.name} Google Calendar` : `${club.name} calendar (demo)`],
        ["Access requested", Google.SCOPE_TEXT[Google.SCOPES.calendar]],
      ]),
    );
    const row = el("div", "dlg-actions");
    const confirm = button("Confirm and publish", "btn-primary", async () => {
      confirm.disabled = true;
      if (liveCal) {
        try {
          const rule = { weekly: ["RRULE:FREQ=WEEKLY"], "every other week": ["RRULE:FREQ=WEEKLY;INTERVAL=2"] }[ev.repeat];
          await Google.insertEvent({ ...ev, description: `${club.name} · posted from the WSU Clubs Officer Hub`, recurrence: rule }, calendarId);
        } catch (err) {
          box.append(el("p", "form-error", `Not published: ${err.message}`));
          confirm.disabled = false;
          return;
        }
      }
      published.unshift({ title: ev.title, start: ev.start.toISOString(), location: ev.location, repeat: ev.repeat, live: liveCal });
      Store.set(`events:${club.id}`, published);
      box.remove();
      form.reset();
      time.value = "18:00";
      drawList();
    });
    const cancel = button("Edit", "btn-neutral", () => box.remove());
    row.append(confirm, cancel);
    box.append(row);
    form.append(box);
  });
  s.append(form);
  return s;
}

// ---------- Members: attendance roster + requests ----------
function membersSection(club, role) {
  const canApprove = Auth.CLUB_ROLES.indexOf(role) >= Auth.CLUB_ROLES.indexOf("vp");
  const s = section("Members & attendance");
  s.id = "members";

  s.append(ClubReport.attendance(club));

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
  const s = section("Leadership & training");
  s.id = "leadership";
  s.append(ClubReport.leadership(club));
  if (role === "president") {
    const handoff = button("Hand off the presidency", "btn-secondary no-print", () => {
      handoff.textContent = "Hand-off started (demo)";
      handoff.disabled = true;
    });
    s.append(handoff);
  } else {
    s.append(el("p", "muted-text", "Only the president can hand off the presidency. If a club is left without one, its faculty advisor can assign a new president."));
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

// ---------- Live check-in ----------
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
  if (next) {
    // The QR code encodes this link; students land on the check-in page.
    const url = `checkin.html?event=${next.id}`;
    const linkBox = el("p", "muted-text checkin-link");
    const open = el("a", "side-link", Prefs.demo() ? "Demo: open it as a student" : "Check-in link");
    open.href = Prefs.demo() ? `${url}&sim=1&as=student` : url;
    open.target = "_blank";
    open.rel = "noopener";
    linkBox.append(`Code opens ${url} · `, open);
    qr.append(linkBox);
  }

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
  emptyState("Sign in to run your club", "The Officer Hub is for student leaders: club officers, vice presidents and presidents.", true);
} else if (Auth.canViewClubReports(profile.user)) {
  emptyState("The Officer Hub is for student leaders", "Students run their clubs here. As a faculty advisor or WSUSA administrator, you can open a view-only report for any club from your dashboard.", false);
  const link = el("a", "btn btn-primary", "Go to club reports");
  link.href = "dashboard.html#club-report";
  main.querySelector(".hero-inner").append(link);
} else if (!ids.length) {
  emptyState("You don't lead a club yet", "Club officers, vice presidents and presidents run their club from here. Ask your club president to add you as an officer, or start a club of your own.", false);
} else {
  const requested = Number(new URLSearchParams(location.search).get("club"));
  const clubId = ids.includes(requested) ? requested : ids[0];
  const club = db.getClub(clubId);
  const role = Auth.clubRole(profile.user.id, clubId);
  const roleLabel = db.membershipsFor(profile.user.id).find((m) => m.clubId === clubId && m.status === "active" && m.role === role).roleLabel;
  document.title = `${club.name} · Officer Hub`;
  main.append(band(club, roleLabel), jumpNav(), overviewSection(club), profileSection(club, role), formsSection(club, role), eventsSection(club), membersSection(club, role), leadershipSection(club, role), filesSection(club), announcementsSection(club));
}
