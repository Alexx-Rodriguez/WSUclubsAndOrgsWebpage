// Shared UI used by every page: header, footer, demo notice, sign-in, club dialog,
// cards, badges, event rows, stat tiles, charts and CSV export. Pages only compose these.
(function () {
  const db = window.MockDB;

  const $ = (sel, root = document) => root.querySelector(sel);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  const fmt = {
    month: new Intl.DateTimeFormat("en-US", { month: "short" }),
    day: new Intl.DateTimeFormat("en-US", { day: "2-digit" }),
    when: new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }),
    time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }),
    date: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }),
    longDate: new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }),
    pct: (n) => (n === null || n === undefined ? "—" : `${Math.round(n * 100)}%`),
    num: (n) => n.toLocaleString("en-US"),
  };

  const PHOTO_ICON = (size) =>
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg>`;
  const CLOSE_ICON = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  const DOT = `<svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="currentColor"/></svg>`;

  /** The uploaded image if there is one, otherwise a labelled placeholder. */
  function clubImage(club, variant = "card") {
    const label = variant === "logo" ? "Logo" : variant === "cover" ? "Cover image" : "Club image";
    const edits = Store.get(`profile:${club.id}`, {}); // officer uploads (demo: kept in this browser)
    const src = variant === "logo" ? edits.logo || club.logoUrl : edits.image || club.imageUrl;
    if (src) {
      const img = el("img", `club-image-${variant}`);
      img.src = src;
      img.alt = `${club.name} ${label.toLowerCase()}`;
      img.style.objectFit = "cover";
      return img;
    }
    const box = el("div", `club-image club-image-${variant}`);
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `${label} placeholder for ${club.name}`);
    box.innerHTML = PHOTO_ICON(variant === "cover" ? 44 : variant === "logo" ? 26 : 32);
    box.append(el("span", "club-image-label", label));
    if (variant === "cover") box.append(el("span", "club-image-note", "Uploaded by club officers"));
    return box;
  }

  /** Dot + label, e.g. "● Active · Fall 2026". Club status comes from the rules in data/mock.js. */
  function badge(tone, text) {
    const b = el("span", `status status-${tone}`);
    b.innerHTML = DOT;
    b.append(text);
    return b;
  }

  function statusBadge(club) {
    const { status, label, detail } = db.clubStatus(club.id);
    return badge(status === "active" ? "ok" : status === "pilot" ? "warn" : "muted", detail ? `${label} · ${detail}` : label);
  }

  function tile(label, value, note, tone) {
    const t = el("div", tone ? `tile tile-${tone}` : "tile");
    t.append(el("span", "tile-label", label), el("span", "tile-value", value));
    if (note) t.append(el("span", "tile-note", note));
    return t;
  }

  function sectionHead(title, aside) {
    const head = el("div", "section-head");
    head.append(el("h2", "h2-detail", title));
    if (aside) head.append(aside);
    return head;
  }

  function clubCard(club) {
    const card = el("article", "card");
    const body = el("div", "card-body");
    // The title button stretches over the whole card, so clicking anywhere opens the club.
    const open = el("button", "card-title card-open", club.name);
    open.type = "button";
    open.addEventListener("click", () => openClub(club));
    body.append(el("span", "card-category", club.category), open);
    const blurb = el("span", "card-blurb", club.description || "This club hasn't added a description yet.");
    if (!club.description) blurb.classList.add("missing");
    const status = el("span", "card-status");
    status.append(statusBadge(club));
    body.append(blurb, status, messageButton(club, "card-message"));
    card.append(clubImage(club), body);
    return card;
  }

  /** "Message officers" button: opens a Google Chat message to the president or an officer. */
  function messageButton(club, extraClass = "") {
    const b = el("button", `btn btn-neutral btn-sm ${extraClass}`.trim(), "Message officers");
    b.type = "button";
    b.setAttribute("aria-label", `Message the officers of ${club.name} in Google Chat`);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      openMessageOfficers(club);
    });
    return b;
  }

  function clubLink(club) {
    const link = el("button", "link-inline", club.name);
    link.type = "button";
    link.addEventListener("click", () => openClub(club));
    return link;
  }

  // ---------- RSVP ("I'm going") ----------
  const myRsvps = () => new Set(Store.get("rsvps", []));
  /** Generated RSVP count for the demo, plus you if you're going. */
  function rsvpCount(ev) {
    const base = [...ev.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 18 + 3;
    return base + (myRsvps().has(ev.id) ? 1 : 0);
  }

  function rsvpButton(ev) {
    const b = el("button", "btn btn-sm rsvp");
    b.type = "button";
    const draw = () => {
      const going = myRsvps().has(ev.id);
      b.className = `btn btn-sm rsvp ${going ? "btn-primary" : "btn-secondary"}`;
      b.textContent = going ? `Going · ${rsvpCount(ev)}` : `I'm going · ${rsvpCount(ev)}`;
      b.setAttribute("aria-pressed", String(going));
      b.setAttribute("aria-label", `${going ? "You're going to" : "RSVP for"} ${ev.title}, ${rsvpCount(ev)} going`);
    };
    b.addEventListener("click", () => {
      if (!Auth.currentProfile()) return openSignIn();
      const set = myRsvps();
      set.has(ev.id) ? set.delete(ev.id) : set.add(ev.id);
      Store.set("rsvps", [...set]);
      draw();
    });
    draw();
    return b;
  }

  /** Google Calendar "add event" link: works without our own server. */
  function googleCalendarUrl(ev) {
    const stamp = (d) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `${ev.title} · ${ev.club.name}`,
      dates: `${stamp(ev.start)}/${stamp(ev.end)}`,
      location: `${ev.building} ${ev.room}, Weber State University, Ogden, UT`,
      details: "Demo event from the WSU Clubs & Organizations mockup.",
      ctz: "America/Denver",
    });
    return `https://calendar.google.com/calendar/render?${params}`;
  }

  /** Event row. compact = home "coming up" panel; calendar = show the Google Calendar link. */
  function eventRow(ev, { showClub = true, compact = false, calendar = false } = {}) {
    const li = el("li", compact ? "event event-compact" : "event");
    const date = el("div", "event-date");
    date.append(el("div", "event-month", fmt.month.format(ev.start)), el("div", "event-day", fmt.day.format(ev.start)));
    const info = el("div", "event-info");
    const meta = el("span", "event-meta");
    if (showClub) meta.append(clubLink(ev.club), compact ? el("br") : " · ");
    meta.append(`${fmt.when.format(ev.start)} · ${ev.building} ${ev.room}`);
    info.append(el("span", "event-title", ev.title), meta);
    li.append(date, info);
    if (calendar) {
      const actions = el("div", "event-actions");
      actions.append(rsvpButton(ev));
      const add = el("button", "btn btn-neutral btn-sm", "Add to calendar");
      add.type = "button";
      add.setAttribute("aria-label", `Add ${ev.title} to your calendar`);
      add.addEventListener("click", () => openCalendarConfirm(ev));
      actions.append(add);
      li.append(actions);
    } else if (!compact) {
      li.append(el("span", "event-tag", "QR check-in"));
    }
    return li;
  }

  /** Single-series column chart: thin bars, 4px rounded tops, hairline grid, hover tooltip, peak labelled. */
  function columnChart({ data, title, valueName, height = 220 }) {
    const figure = el("figure", "chart");
    figure.append(el("figcaption", "chart-title", title));
    const plot = el("div", "chart-plot");
    const tip = el("div", "chart-tip");
    tip.hidden = true;
    plot.append(tip);
    figure.append(plot);

    function draw() {
      plot.querySelector("svg")?.remove();
      const width = Math.max(280, plot.clientWidth || 640);
      const pad = { top: 22, right: 8, bottom: 26, left: 40 };
      const w = width - pad.left - pad.right;
      const h = height - pad.top - pad.bottom;
      const max = Math.max(1, ...data.map((d) => d.value));
      const raw = max / 3;
      const mag = 10 ** Math.floor(Math.log10(raw));
      const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
      const top = Math.ceil(max / step) * step;
      const y = (v) => pad.top + h - (v / top) * h;
      const band = w / data.length;
      const barW = Math.min(24, band * 0.6);
      const every = Math.ceil((data.length * 44) / w);
      const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
      const compact = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(v));

      let svg = `<svg width="${width}" height="${height}" role="img" aria-label="${title}">`;
      for (let v = 0; v <= top; v += step) {
        svg += `<line class="chart-grid" x1="${pad.left}" x2="${width - pad.right}" y1="${y(v)}" y2="${y(v)}"/>`;
        svg += `<text class="chart-axis" x="${pad.left - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`;
      }
      data.forEach((d, i) => {
        const cx = pad.left + band * i + band / 2;
        const x0 = cx - barW / 2;
        const y0 = y(d.value);
        const r = Math.min(4, barW / 2, pad.top + h - y0);
        const base = pad.top + h;
        if (d.value > 0) {
          svg += `<path class="chart-bar" d="M${x0},${base} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + barW - r} Q${x0 + barW},${y0} ${x0 + barW},${y0 + r} V${base} Z"/>`;
        }
        if (i === peak) svg += `<text class="chart-value" x="${cx}" y="${y0 - 6}" text-anchor="middle">${fmt.num(d.value)}</text>`;
        if (i % every === 0) svg += `<text class="chart-axis" x="${cx}" y="${height - 8}" text-anchor="middle">${d.label}</text>`;
        svg += `<rect class="chart-hit" data-i="${i}" x="${pad.left + band * i}" y="${pad.top}" width="${band}" height="${h}"/>`;
      });
      svg += `<line class="chart-baseline" x1="${pad.left}" x2="${width - pad.right}" y1="${pad.top + h}" y2="${pad.top + h}"/></svg>`;
      plot.insertAdjacentHTML("beforeend", svg);

      plot.querySelectorAll(".chart-hit").forEach((hit) => {
        hit.addEventListener("mouseenter", () => {
          const d = data[+hit.dataset.i];
          tip.replaceChildren(el("strong", "", d.tooltip || d.label), el("span", "", `${fmt.num(d.value)} ${valueName}`));
          tip.hidden = false;
          const bx = +hit.getAttribute("x") + +hit.getAttribute("width") / 2;
          tip.style.left = `${Math.min(Math.max(bx, 70), width - 70)}px`;
          tip.style.top = `${Math.max(0, y(d.value) - 52)}px`;
          hit.classList.add("is-hover");
        });
        hit.addEventListener("mouseleave", () => {
          tip.hidden = true;
          hit.classList.remove("is-hover");
        });
      });
    }

    requestAnimationFrame(draw);
    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(draw, 150);
    });
    return figure;
  }

  function downloadCsv(filename, rows) {
    const cell = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const blob = new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" });
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Calendar file for Outlook / Apple Calendar. Generated in the browser; no server needed. */
  function downloadIcs(ev) {
    const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const esc = (t) => String(t).replace(/[\\,;]/g, (c) => `\\${c}`);
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//WSU Clubs demo//EN",
      "BEGIN:VEVENT",
      `UID:${ev.id}@clubs-demo.weber.edu`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(ev.start)}`,
      `DTEND:${stamp(ev.end)}`,
      `SUMMARY:${esc(`${ev.title} · ${ev.club.name}`)}`,
      `LOCATION:${esc(`${ev.building} ${ev.room}, Weber State University, Ogden, UT`)}`,
      "DESCRIPTION:Demo event from the WSU Clubs & Organizations mockup.",
      "END:VEVENT",
      "END:VCALENDAR",
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${ev.club.name.replace(/[^a-z0-9]+/gi, "-")}-${ev.start.toISOString().slice(0, 10)}.ics`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** A club's Google Drive files: placeholders from mock data plus links officers added in this browser. */
  function clubFiles(clubId) {
    return [...db.clubDocs(clubId), ...Store.get(`docs:${clubId}`, [])];
  }

  function clubFilesList(club) {
    const ul = el("ul", "file-list");
    for (const f of clubFiles(club.id)) {
      const li = el("li", "file-row");
      if (f.url) {
        const a = el("a", "side-link", f.title);
        a.href = f.url;
        a.target = "_blank";
        a.rel = "noopener";
        li.append(a);
      } else {
        li.append(el("span", "person-name", f.title));
      }
      li.append(el("span", "person-role", f.url ? f.kind : `${f.kind} · [Drive link]`));
      ul.append(li);
    }
    return ul;
  }

  /** Clears everything viewers changed in this demo (keeps theme, text size and demo mode). */
  function resetDemo() {
    if (!window.confirm("Reset the demo? This clears sign-in, messages, RSVPs, check-ins, drafts and notification settings saved in this browser.")) return;
    const keep = new Set(["theme", "textSize", "demoMode"]);
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("wsuClubsDemo:") && !keep.has(k.slice("wsuClubsDemo:".length)))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* storage unavailable: nothing to clear */
    }
    location.href = "index.html";
  }

  // ---------- Small builders shared by the dashboard pages ----------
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

  function button(label, cls, onClick) {
    const b = el("button", `btn ${cls}`, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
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

  /** Header "Display" menu: theme and text size, saved in this browser (js/prefs.js). */
  function displayMenu() {
    const wrap = el("div", "display-menu");
    const toggle = el("button", "display-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "display-panel");
    toggle.innerHTML = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 3a9 9 0 0 1 0 18" fill="currentColor"/></svg>`;
    toggle.append(" Display");
    const panel = el("div", "display-panel");
    panel.id = "display-panel";
    panel.hidden = true;
    const group = (legend, name, options, current, kind) => {
      const fs = el("fieldset", "display-group");
      fs.append(el("legend", "field-label", legend));
      for (const o of options) {
        const label = el("label", "display-option");
        const input = el("input");
        input.type = "radio";
        input.name = name;
        input.value = o.key;
        input.checked = o.key === current;
        input.addEventListener("change", () => Prefs.set(kind, o.key));
        label.append(input, o.label);
        fs.append(label);
      }
      return fs;
    };
    const demoGroup = el("fieldset", "display-group");
    demoGroup.append(el("legend", "field-label", "Demo mode"));
    for (const [value, label] of [["on", "On: show presenter tools"], ["off", "Off"]]) {
      const l = el("label", "display-option");
      const i = el("input");
      i.type = "radio";
      i.name = "pref-demo";
      i.checked = (value === "on") === Prefs.demo();
      i.addEventListener("change", () => {
        Prefs.setDemo(value === "on");
        location.reload();
      });
      l.append(i, label);
      demoGroup.append(l);
    }
    panel.append(group("Theme", "pref-theme", Prefs.THEMES, Prefs.theme(), "theme"), group("Text size", "pref-size", Prefs.SIZES, Prefs.size(), "size"), demoGroup);
    const close = () => {
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    };
    toggle.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
    });
    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) close();
    });
    wrap.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.hidden) {
        close();
        toggle.focus();
      }
    });
    wrap.append(toggle, panel);
    return wrap;
  }

  // ---------- Google Calendar: confirm before writing anything ----------
  function resetDialog(dlg) {
    [...dlg.children].forEach((c) => c.classList.contains("dlg-close") || c.remove());
  }

  function definitionList(rows) {
    const dl = el("dl", "confirm-list");
    for (const [term, value] of rows) dl.append(el("dt", "", term), el("dd", "", value));
    return dl;
  }

  /** Shows exactly what will be added and what access Google will ask for, then adds it. Also offers web link and .ics. */
  function openCalendarConfirm(ev, { onAdded } = {}) {
    const dlg = makeDialog("calendar-dialog", "calendar-title");
    dlg.classList.add("dlg-narrow");
    resetDialog(dlg);
    const live = Google.isLive();
    const body = el("div", "dlg-body");
    const title = el("h2", "dlg-title", "Add to your calendar");
    title.id = "calendar-title";
    const when = `${fmt.longDate.format(ev.start)}, ${fmt.time.format(ev.start)} – ${fmt.time.format(ev.end)}`;
    body.append(
      el("p", "eyebrow", ev.club.name),
      title,
      definitionList([
        ["Event", ev.title],
        ["When", when],
        ["Where", `${ev.building} ${ev.room}, Weber State University`],
        ["Reminder", "Pop-up 30 minutes before"],
        ["Calendar", "Your Google Calendar (WSU account)"],
        ["Access requested", Google.SCOPE_TEXT[Google.SCOPES.calendar]],
      ]),
      el("p", "info-box", live ? "Google will ask you to sign in and approve calendar access the first time." : "Demo mode: Google isn't connected yet, so nothing will be added to a real calendar. The web link and .ics file below do work."),
    );
    const status = el("p", "assign-result");
    status.setAttribute("role", "status");
    const add = button("Add to Google Calendar", "btn-primary", async () => {
      add.disabled = true;
      if (!live) {
        status.replaceChildren(badge("ok", "Added (demo): nothing was written to Google"));
        onAdded?.();
        return;
      }
      status.replaceChildren(el("span", "muted-text", "Adding…"));
      try {
        const created = await Google.insertEvent({ title: `${ev.title} · ${ev.club.name}`, start: ev.start, end: ev.end, location: `${ev.building} ${ev.room}, Weber State University, Ogden, UT`, description: `Club event from WSU Clubs & Organizations.` });
        const link = el("a", "side-link", "Open it in Google Calendar");
        link.href = created.htmlLink;
        link.target = "_blank";
        link.rel = "noopener";
        status.replaceChildren(badge("ok", "Added to your Google Calendar. "), link);
        onAdded?.();
      } catch (err) {
        status.replaceChildren(el("span", "form-error", `Not added: ${err.message}`));
        add.disabled = false;
      }
    });
    const web = el("a", "btn btn-neutral", "Open in Google Calendar (web)");
    web.href = googleCalendarUrl(ev);
    web.target = "_blank";
    web.rel = "noopener";
    const ics = button("Download .ics (Outlook, Apple)", "btn-neutral", () => downloadIcs(ev));
    const actions = el("div", "dlg-actions");
    actions.append(add, web, ics);
    body.append(actions, status);
    dlg.append(body);
    dlg.showModal();
  }

  // ---------- Google Chat: message a club's president or officers ----------
  function openMessageOfficers(club) {
    const profile = Auth.currentProfile();
    if (!profile) return openSignIn();
    const dlg = makeDialog("message-dialog", "message-title");
    dlg.classList.add("dlg-narrow");
    resetDialog(dlg);
    const live = Google.isLive();
    const leaders = db.clubLeaders(club.id).filter((l) => l.role !== "advisor");
    const body = el("div", "dlg-body");
    const title = el("h2", "dlg-title", "Message officers");
    title.id = "message-title";
    body.append(el("p", "eyebrow", club.name), title);
    if (!leaders.length) {
      body.append(el("p", "info-box", "This club has no officers listed yet."));
      dlg.append(body);
      return dlg.showModal();
    }
    const to = el("select", "input");
    to.id = "message-to";
    for (const l of leaders) {
      const o = el("option", "", `${l.roleLabel}: ${l.user.name} <${l.user.email}>`);
      o.value = l.user.id;
      to.append(o);
    }
    const text = el("textarea", "input textarea");
    text.id = "message-text";
    text.rows = 4;
    text.maxLength = 1000;
    text.placeholder = "Hi! I'm interested in joining…";
    const f1 = el("label", "field");
    f1.htmlFor = "message-to";
    f1.append(el("span", "field-label", "To"), to);
    const f2 = el("label", "field");
    f2.htmlFor = "message-text";
    f2.append(el("span", "field-label", "Message"), text);
    const status = el("div", "assign-result");
    status.setAttribute("role", "status");
    const next = button("Review message", "btn-primary align-start", () => {
      const msg = text.value.trim();
      if (!msg) return status.replaceChildren(el("p", "form-error", "Write a message first."));
      const recipient = db.getUser(to.value);
      // Confirmation step: show exactly what will be sent, from whom, to whom.
      const confirm = el("div", "confirm-box");
      confirm.append(
        definitionList([
          ["From", `${profile.user.name} <${profile.user.email}>`],
          ["To", `${recipient.name} <${recipient.email}>`],
          ["Via", "Google Chat direct message"],
          ["Message", msg],
          ["Access requested", [Google.SCOPES.spacesCreate, Google.SCOPES.chatSend].map((sc) => Google.SCOPE_TEXT[sc]).join("; ")],
        ]),
      );
      const send = button("Send in Google Chat", "btn-primary", async () => {
        send.disabled = true;
        back.disabled = true;
        if (!live) {
          const open = el("a", "side-link", "Open Google Chat");
          open.href = "https://chat.google.com/";
          open.target = "_blank";
          open.rel = "noopener";
          return confirm.append(badge("ok", `Sent to ${recipient.name} (demo: nothing was sent). `), open);
        }
        try {
          const space = await Google.sendDirectMessage(recipient.email, msg);
          const open = el("a", "side-link", "Open the conversation in Google Chat");
          open.href = Google.spaceUrl(space);
          open.target = "_blank";
          open.rel = "noopener";
          confirm.append(badge("ok", `Sent to ${recipient.name}. `), open);
        } catch (err) {
          confirm.append(el("p", "form-error", `Not sent: ${err.message}`));
          send.disabled = back.disabled = false;
        }
      });
      const back = button("Edit", "btn-neutral", () => status.replaceChildren());
      const row = el("div", "dlg-actions");
      row.append(send, back);
      confirm.append(row);
      status.replaceChildren(confirm);
    });
    body.append(f1, f2, next, status, el("p", "muted-text", live ? "Messages go from your WSU Google account." : "Demo mode: Google isn't connected yet, so nothing is sent."));
    dlg.append(body);
    dlg.showModal();
  }

  // ---------- Site-wide search: clubs, events, and (for students) opted-in people ----------
  function openSearch() {
    const dlg = makeDialog("search-dialog", "search-title");
    dlg.classList.add("dlg-narrow", "dlg-search");
    resetDialog(dlg);
    const profile = Auth.currentProfile();
    const body = el("div", "dlg-body");
    const title = el("h2", "sr-only", "Search");
    title.id = "search-title";
    const input = el("input", "input input-lg");
    input.type = "search";
    input.placeholder = "Search clubs, events, people…";
    input.setAttribute("aria-label", "Search clubs, events and people");
    const results = el("div", "search-results");
    results.setAttribute("aria-live", "polite");
    const upcoming = db.upcomingEvents({ limit: Infinity }).filter((e) => e.start - db.now < 30 * 24 * 60 * 60 * 1000);
    const canSeePeople = profile?.user.role === "student";
    const people = canSeePeople ? db.users.filter((u) => u.role === "student" && u.id !== profile.user.id && Store.get(`share:${u.id}`, Boolean(u.sharesClubs))) : [];
    const group = (heading, items, render, more) => {
      if (!items.length) return null;
      const sec = el("section", "search-group");
      const ul = el("ul");
      ul.append(...items.map((x) => {
        const li = el("li");
        li.append(render(x));
        return li;
      }));
      sec.append(el("h3", "field-label", heading), ul);
      if (more) sec.append(more);
      return sec;
    };
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) return results.replaceChildren(el("p", "muted-text", canSeePeople ? "Type at least 2 letters. Searches clubs, upcoming events and students who share their profile." : "Type at least 2 letters. Searches clubs and upcoming events."));
      const rank = (c) => {
        const name = c.name.toLowerCase();
        if (name.startsWith(q) || name.split(/[\s(/-]+/).some((w) => w.startsWith(q))) return 0;
        if (name.includes(q) || c.category.toLowerCase().includes(q)) return 1;
        return (c.description || "").toLowerCase().includes(q) ? 2 : 3;
      };
      const clubs = db.clubs.filter((c) => rank(c) < 3).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
      const evs = upcoming.filter((e) => `${e.title} ${e.club.name} ${e.building}`.toLowerCase().includes(q));
      const ppl = people.filter((u) => `${u.name} ${u.major}`.toLowerCase().includes(q));
      const clubLinkTo = (c) => {
        const a = el("a", "search-hit", c.name);
        a.href = `club.html?id=${c.id}`;
        a.append(el("span", "muted-text", ` · ${c.category}`));
        return a;
      };
      const parts = [
        group(`Clubs (${clubs.length})`, clubs.slice(0, 6), clubLinkTo),
        group(`Events in the next 30 days (${evs.length})`, evs.slice(0, 5), (e) => {
          const a = el("a", "search-hit", e.title);
          a.href = `club.html?id=${e.clubId}`;
          a.append(el("span", "muted-text", ` · ${e.club.name} · ${fmt.when.format(e.start)}`));
          return a;
        }),
        group(`People (${ppl.length})`, ppl.slice(0, 5), (u) => {
          const a = el("a", "search-hit", u.name);
          a.href = `network.html`;
          a.append(el("span", "muted-text", ` · ${u.major}`));
          return a;
        }),
      ].filter(Boolean);
      results.replaceChildren(...(parts.length ? parts : [el("p", "muted-text", `Nothing matches “${input.value.trim()}”.`)]));
    };
    let t;
    input.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(draw, 120);
    });
    body.append(title, input, results);
    dlg.append(body);
    draw();
    dlg.showModal();
    input.focus();
  }

  // ---------- Notifications: bell, unread badge, drawer ----------
  function notificationState() {
    return { read: new Set(Store.get("notifRead", [])), snoozed: Store.get("notifSnoozed", {}) };
  }

  function visibleNotifications(userId) {
    const { snoozed } = notificationState();
    const base = db.notificationsFor(userId);
    const have = new Set(base.map((n) => n.id));
    const rsvped = [...myRsvps()]
      .map((id) => db.events.find((e) => e.id === id))
      .filter((e) => e && e.start > db.now && e.start - db.now < 7 * 24 * 60 * 60 * 1000 && !have.has(`ev-${e.id}`))
      .map((e) => ({ id: `ev-${e.id}`, type: "reminder", clubId: e.clubId, title: `${e.title} · ${db.getClub(e.clubId).name}`, body: `You're going. ${fmt.when.format(e.start)} in ${e.building} ${e.room}.`, at: db.now }));
    const prefs = Store.get("notifPrefs", { reminders: true, announcements: true, muted: [] });
    return [...rsvped, ...base]
      .filter((n) => !(snoozed[n.id] && snoozed[n.id] > Date.now()))
      .filter((n) => (n.type === "reminder" ? prefs.reminders : prefs.announcements))
      .filter((n) => !n.clubId || !prefs.muted.includes(n.clubId));
  }

  function unreadCount(userId) {
    const { read } = notificationState();
    return visibleNotifications(userId).filter((n) => !read.has(n.id)).length;
  }

  function bellButton(profile) {
    const b = el("button", "bell");
    b.type = "button";
    b.innerHTML = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`;
    const badgeEl = el("span", "bell-count");
    b.append(badgeEl);
    const refresh = () => {
      const n = unreadCount(profile.user.id);
      badgeEl.textContent = n > 9 ? "9+" : String(n);
      badgeEl.hidden = n === 0;
      b.setAttribute("aria-label", n ? `Notifications, ${n} unread` : "Notifications, none unread");
    };
    refresh();
    b.addEventListener("click", () => openNotifications(profile, refresh));
    return b;
  }

  function openNotifications(profile, onChange) {
    const dlg = makeDialog("notif-dialog", "notif-title");
    dlg.classList.add("dlg-drawer");
    resetDialog(dlg);
    const body = el("div", "dlg-body");
    const title = el("h2", "dlg-title", "Notifications");
    title.id = "notif-title";
    const FILTERS = [["all", "All"], ["reminder", "Event reminders"], ["announcement", "Club announcements"]];
    let filter = "all";
    const tabs = el("div", "notif-tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Filter notifications");
    const list = el("ul", "notif-list");
    const markAll = button("Mark all read", "btn-neutral btn-sm", () => {
      Store.set("notifRead", [...new Set([...Store.get("notifRead", []), ...visibleNotifications(profile.user.id).map((n) => n.id)])]);
      draw();
    });
    function draw() {
      const { read } = notificationState();
      tabs.replaceChildren(
        ...FILTERS.map(([key, label]) => {
          const t = button(label, "btn-sm filter-tab");
          t.setAttribute("aria-pressed", String(key === filter));
          t.addEventListener("click", () => {
            filter = key;
            draw();
          });
          return t;
        }),
      );
      const items = visibleNotifications(profile.user.id).filter((n) => filter === "all" || n.type === filter);
      list.replaceChildren(
        ...(items.length
          ? items.map((n) => {
              const li = el("li", read.has(n.id) ? "notif" : "notif notif-unread");
              const head = el("div", "notif-head");
              if (!read.has(n.id)) head.append(el("span", "notif-new", "New"));
              head.append(el("span", "chat-msg-role", n.type === "reminder" ? "Event reminder" : "Announcement"), el("span", "chat-msg-time", fmt.when.format(n.at)));
              li.append(head, el("strong", "notif-title", n.title), el("p", "chat-msg-text", n.body));
              const actions = el("div", "row-actions");
              if (!read.has(n.id))
                actions.append(
                  button("Mark read", "btn-neutral btn-sm", () => {
                    Store.set("notifRead", [...read, n.id]);
                    draw();
                  }),
                );
              actions.append(
                button("Snooze 1 day", "btn-neutral btn-sm", () => {
                  Store.set("notifSnoozed", { ...notificationState().snoozed, [n.id]: Date.now() + 24 * 60 * 60 * 1000 });
                  draw();
                }),
              );
              if (n.clubId) actions.append(button("Open club", "btn-neutral btn-sm", () => openClub(db.getClub(n.clubId))));
              li.append(actions);
              return li;
            })
          : [el("li", "event-empty", "You're all caught up.")]),
      );
      onChange?.();
    }
    // Settings: which kinds of alerts, muted clubs, weekly email digest
    const settings = el("div", "notif-settings");
    settings.hidden = true;
    const settingsBtn = button("Settings", "btn-neutral btn-sm", () => {
      settings.hidden = !settings.hidden;
      settingsBtn.setAttribute("aria-expanded", String(!settings.hidden));
      if (!settings.hidden) drawSettings();
    });
    settingsBtn.setAttribute("aria-expanded", "false");
    function drawSettings() {
      const prefs = Store.get("notifPrefs", { reminders: true, announcements: true, digest: false, muted: [] });
      const save = (next) => {
        Store.set("notifPrefs", { ...prefs, ...next });
        drawSettings();
        draw();
      };
      const toggleRow = (label, note, on, key) => {
        const l = el("label", "check toggle");
        const i = el("input");
        i.type = "checkbox";
        i.checked = on;
        i.addEventListener("change", () => save({ [key]: i.checked }));
        const t = el("span");
        t.append(el("strong", "", label), el("br"), el("span", "tile-note", note));
        l.append(i, t);
        return l;
      };
      const clubs = db.memberClubs(profile.user.id);
      const mutes = el("fieldset", "display-group");
      mutes.append(el("legend", "field-label", "Clubs"));
      for (const m of clubs) {
        const l = el("label", "display-option");
        const i = el("input");
        i.type = "checkbox";
        i.checked = !prefs.muted.includes(m.clubId);
        i.addEventListener("change", () => save({ muted: i.checked ? prefs.muted.filter((id) => id !== m.clubId) : [...prefs.muted, m.clubId] }));
        l.append(i, m.club.name);
        mutes.append(l);
      }
      settings.replaceChildren(
        el("h3", "h3-sub", "Notification settings"),
        toggleRow("Event reminders", "Your clubs' events this week and events you RSVP'd to", prefs.reminders, "reminders"),
        toggleRow("Club announcements", "Posts from club officers and WSUSA notices", prefs.announcements, "announcements"),
        toggleRow("Weekly email digest", `A Monday summary sent to ${profile.user.email} (demo: no email is sent)`, prefs.digest, "digest"),
        ...(clubs.length ? [mutes] : []),
      );
    }
    draw();
    const head = el("div", "notif-top");
    const headActions = el("div", "row-actions");
    headActions.append(settingsBtn, markAll);
    head.append(title, headActions);
    body.append(head, settings, tabs, list, el("p", "muted-text", "Demo notifications. Snoozed items come back after a day."));
    dlg.append(body);
    dlg.showModal();
  }

  // ---------- Campus activity: a static strip with the latest item, plus a drawer ----------
  function timeAgo(d) {
    const mins = Math.max(1, Math.round((db.now - d) / 60000));
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    return hrs < 24 ? `${hrs} hr ago` : `${Math.round(hrs / 24)} d ago`;
  }

  const ACTIVITY_LABEL = { "check-in": "Check-ins", rsvp: "RSVPs", room: "Room change", wsusa: "WSUSA" };

  function activityStrip() {
    const feed = db.activityFeed();
    const strip = el("div", "activity-strip");
    const inner = el("div", "container activity-inner");
    const latest = feed[0];
    inner.append(el("span", "activity-label", "Latest activity"), el("span", "activity-text", `${latest.text}${latest.club ? ` · ${latest.club.name}` : ""} · ${timeAgo(latest.at)}`));
    const all = el("button", "link-inline activity-all", "See all activity");
    all.type = "button";
    all.addEventListener("click", () => openActivity(feed));
    inner.append(all);
    strip.append(inner);
    return strip;
  }

  function openActivity(feed) {
    const dlg = makeDialog("activity-dialog", "activity-title");
    dlg.classList.add("dlg-drawer");
    resetDialog(dlg);
    const body = el("div", "dlg-body");
    const title = el("h2", "dlg-title", "Campus activity");
    title.id = "activity-title";
    const list = el("ul", "notif-list");
    for (const a of feed) {
      const li = el("li", "notif activity-item");
      const avatar = a.club ? clubImage(a.club, "logo") : el("div", "club-image club-image-logo");
      avatar.classList.add("activity-avatar");
      const text = el("div", "activity-body");
      const head = el("div", "notif-head");
      head.append(el("span", "chat-msg-role", ACTIVITY_LABEL[a.kind]), el("span", "chat-msg-time", `${fmt.when.format(a.at)} · ${timeAgo(a.at)}`));
      text.append(head, el("p", "chat-msg-text", a.text));
      const links = el("div", "row-actions");
      if (a.club) links.append(clubLink(a.club));
      if (a.place) {
        const map = el("a", "side-link", a.place);
        map.href = `https://www.google.com/maps/search/${encodeURIComponent(`${a.place.replace(/ \d+$/, "")}, Weber State University, Ogden, UT`)}`;
        map.target = "_blank";
        map.rel = "noopener";
        map.setAttribute("aria-label", `${a.place} on Google Maps (opens in a new tab)`);
        links.append(map);
      }
      text.append(links);
      li.append(avatar, text);
      list.append(li);
    }
    body.append(title, el("p", "muted-text", "Demo activity. Check-ins are shown as totals so no student is named."), list);
    dlg.append(body);
    dlg.showModal();
  }

  // Header, notice and footer are rendered here so every page shares one copy.
  function renderChrome(activePage) {
    const profile = Auth.currentProfile();
    const header = $("#site-header");
    header.className = "site-header";
    const row = el("div", "container header-row");
    const brand = el("a", "brand");
    brand.href = "index.html";
    brand.append(el("span", "brand-name", "Weber State"), el("span", "brand-sub", "Clubs & Organizations"));
    const nav = el("nav", "nav");
    nav.setAttribute("aria-label", "Primary");
    const links = [
      ["clubs", "index.html#directory", "Clubs"],
      ["events", "events.html", "Events"],
      ["network", "network.html", "Connections"],
      ["start", "start-a-club.html", "Start a club"],
    ];
    if (profile) links.push(["messages", "messages.html", "Messages"]);
    if (profile && Auth.ledClubIds(profile.user.id).length) links.push(["officer", "officer.html", "Officer Hub"]);
    if (profile) links.push(["dashboard", "dashboard.html", "Dashboard"]);
    for (const [key, href, label] of links) {
      const a = el("a", "", label);
      a.href = href;
      if (key === activePage) a.setAttribute("aria-current", "page");
      nav.append(a);
    }
    nav.append(displayMenu());
    nav.id = "primary-nav";

    // The signed-in name stays visible on phones; the links fold into the "Menu" dropdown.
    const account = el("button", "btn-header");
    account.type = "button";
    if (profile) {
      account.textContent = profile.user.first;
      account.setAttribute("aria-label", `Signed in as ${profile.user.name}, ${profile.roleLabel}. Switch profile or sign out`);
    } else {
      account.textContent = "Sign in";
    }
    account.addEventListener("click", openSignIn);

    const menu = el("button", "menu-toggle");
    menu.type = "button";
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-controls", "primary-nav");
    menu.innerHTML = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
    menu.append(el("span", "menu-label", "Menu"));
    const setOpen = (open) => {
      header.classList.toggle("menu-open", open);
      menu.setAttribute("aria-expanded", String(open));
    };
    menu.addEventListener("click", () => setOpen(!header.classList.contains("menu-open")));
    header.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && header.classList.contains("menu-open")) {
        setOpen(false);
        menu.focus();
      }
    });
    document.addEventListener("click", (e) => {
      if (!header.contains(e.target)) setOpen(false);
    });

    const actions = el("div", "header-actions");
    const search = el("button", "bell");
    search.type = "button";
    search.setAttribute("aria-label", "Search the site (press /)");
    search.innerHTML = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`;
    search.addEventListener("click", openSearch);
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        openSearch();
      }
    });
    actions.append(search);
    if (profile) actions.append(bellButton(profile));
    actions.append(account, menu);
    row.append(brand, nav, actions);
    header.replaceChildren(row);

    // Fold the links into the Menu dropdown whenever they don't fit on one row (the width depends on the role).
    const fit = () => {
      const open = header.classList.contains("menu-open");
      header.classList.remove("nav-collapsed", "menu-open");
      const oneRow = row.offsetHeight <= 84; // a single row is 72px tall; wrapping makes it much taller
      header.classList.toggle("nav-collapsed", window.innerWidth <= 820 || !oneRow);
      if (open && header.classList.contains("nav-collapsed")) header.classList.add("menu-open");
    };
    fit();
    document.fonts?.ready.then(fit);
    let fitTimer;
    window.addEventListener("resize", () => {
      clearTimeout(fitTimer);
      fitTimer = setTimeout(fit, 100);
    });

    const notice = el("div", "demo-notice");
    notice.setAttribute("role", "note");
    const inner = el("div", "container");
    inner.append(el("strong", "", "Demo data. "), "Club names are real; people, events, attendance, roles and reviews are made up for this mockup.");
    if (Prefs.demo()) {
      const tools = el("span", "demo-tools");
      const tour = el("button", "link-inline", "Start guided tour");
      tour.type = "button";
      tour.addEventListener("click", () => window.Tour?.start());
      const reset = el("button", "link-inline", "Reset demo");
      reset.type = "button";
      reset.addEventListener("click", resetDemo);
      tools.append(tour, reset);
      inner.append(tools);
    }
    notice.append(inner);
    header.after(notice);
    notice.after(activityStrip());

    const footer = $("#site-footer");
    footer.className = "site-footer";
    const frow = el("div", "container footer-row");
    const help = el("a", "footer-link", "Help & FAQ · Contact WSUSA");
    help.href = "help.html";
    const follow = el("span", "footer-social", "Follow WSUSA: [Instagram] · [TikTok] · [Facebook]");
    frow.append(el("span", "", "Weber State University · WSUSA"), follow, help);
    footer.replaceChildren(frow);
  }

  function makeDialog(id, labelledBy) {
    let dlg = document.getElementById(id);
    if (dlg) return dlg;
    dlg = el("dialog");
    dlg.id = id;
    dlg.setAttribute("aria-labelledby", labelledBy);
    const close = el("button", "dlg-close");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.innerHTML = CLOSE_ICON;
    close.addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
    dlg.append(close);
    document.body.append(dlg);
    return dlg;
  }

  function openSignIn(opts = {}) {
    const dlg = makeDialog("signin-dialog", "signin-title");
    dlg.classList.add("dlg-narrow");
    const current = Auth.currentProfile();
    const body = el("div", "dlg-body signin");
    body.append(el("p", "eyebrow", "Demo sign-in"), el("h2", "dlg-title", "Choose a profile"));
    body.lastChild.id = "signin-title";
    body.append(el("p", "dlg-desc", "The real site uses WSU single sign-on. For this mockup, pick who you want to be and see what that role can see."));
    const list = el("ul", "profile-list");
    for (const p of db.demoProfiles) {
      const user = db.getUser(p.userId);
      const li = el("li");
      const b = el("button", current?.key === p.key ? "profile-option is-current" : "profile-option");
      b.type = "button";
      b.append(el("span", "profile-role", p.roleLabel), el("span", "profile-name", `${user.name} · ${user.email}`), el("span", "profile-summary", p.summary));
      b.addEventListener("click", () => Auth.signIn(p.key, opts.returnTo));
      li.append(b);
      list.append(li);
    }
    body.append(list);
    if (current) {
      const out = el("button", "btn btn-secondary", "Sign out");
      out.type = "button";
      out.addEventListener("click", Auth.signOut);
      body.append(out);
    }
    dlg.querySelector(".dlg-body")?.remove();
    dlg.append(body);
    dlg.showModal();
  }

  /**
   * Club chat. Every club member can read it. Connect Google once (remembered); messages load fresh
   * each time the page opens and are never saved. Live when Google is configured and the club has a
   * Chat space in js/google-config.js; otherwise shows generated demo messages.
   */
  function chatPanel(club, profile) {
    const panel = el("div", "chat-panel");
    const space = Google.config.chatSpaces?.[club.id];
    const live = Google.isLive() && Boolean(space);
    const note = el("p", "muted-text", live ? "Live from Google Chat. Messages load fresh each time and aren't stored here." : "Demo: messages are made up, load fresh each time, and nothing you type is sent or saved.");
    const isMember = profile && Auth.clubRole(profile.user.id, club.id) !== null;

    if (!profile) {
      panel.append(el("p", "dlg-desc", "Sign in to see this club's Google Chat."));
      const b = el("button", "btn btn-secondary btn-sm align-start", "Sign in");
      b.type = "button";
      b.addEventListener("click", openSignIn);
      panel.append(b);
      return panel;
    }
    if (!isMember) {
      panel.append(el("p", "dlg-desc", "Club members can read and reply to this club's Google Chat here. Join the club to take part."));
      return panel;
    }

    function drawConnect() {
      const b = el("button", "btn btn-primary btn-sm align-start", "Connect Google");
      b.type = "button";
      b.addEventListener("click", () => {
        Store.set("googleConnected", true);
        load();
      });
      panel.replaceChildren(el("p", "dlg-desc", "Connect your WSU Google account once to read and reply to your club chats here. You won't need to sign in again."), b, note);
    }

    function load() {
      panel.replaceChildren(el("p", "muted-text", "Loading recent messages from Google Chat…"));
      if (!live) return void setTimeout(() => drawChat(db.clubChat(club.id)), 500); // stands in for the live fetch
      Google.listMessages(space)
        .then((msgs) => drawChat(msgs.map((m) => ({ user: { name: m.sender?.displayName || "Club member" }, roleLabel: "Member", text: m.text || "(attachment)", at: new Date(m.createTime) }))))
        .catch((err) => {
          const retry = el("button", "btn btn-secondary btn-sm align-start", "Try again");
          retry.type = "button";
          retry.addEventListener("click", load);
          panel.replaceChildren(el("p", "form-error", `Couldn't load Google Chat: ${err.message}`), retry);
        });
    }

    function message(m, mine) {
      const li = el("li", mine ? "chat-msg chat-msg-mine" : "chat-msg");
      const meta = el("div", "chat-msg-head");
      meta.append(el("span", "chat-msg-name", mine ? "You" : m.user.name));
      if (!mine && m.roleLabel !== "Member") meta.append(el("span", "chat-msg-role", m.roleLabel));
      meta.append(el("span", "chat-msg-time", fmt.when.format(m.at)));
      li.append(meta, el("p", "chat-msg-text", m.text));
      return li;
    }

    function drawChat(msgs) {
      const log = el("ul", "chat-log");
      log.setAttribute("role", "log");
      log.setAttribute("aria-label", `${club.name} Google Chat, recent messages`);
      log.append(...(msgs.length ? msgs.map((m) => message(m, false)) : [el("li", "muted-text", "No messages yet.")]));

      const form = el("form", "chat-reply");
      const label = el("label", "sr-only", "Reply to the club chat");
      label.htmlFor = `chat-reply-${club.id}`;
      const input = el("input", "input");
      input.id = `chat-reply-${club.id}`;
      input.type = "text";
      input.maxLength = 500;
      input.placeholder = "Reply to the club…";
      input.autocomplete = "off";
      const send = el("button", "btn btn-primary", "Send");
      send.type = "submit";
      form.append(label, input, send);
      const error = el("p", "form-error");
      error.hidden = true;
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        error.hidden = true;
        if (live) {
          send.disabled = true;
          try {
            await Google.createMessage(space, text);
          } catch (err) {
            error.textContent = `Not sent: ${err.message}`;
            error.hidden = false;
            send.disabled = false;
            return;
          }
          send.disabled = false;
        }
        log.append(message({ text, at: new Date() }, true)); // demo: shown on this page only, never saved
        input.value = "";
        log.scrollTop = log.scrollHeight;
      });

      const foot = el("div", "chat-foot");
      const open = el("a", "side-link", "Open in Google Chat");
      open.href = live ? Google.spaceUrl({ name: space }) : "https://chat.google.com/";
      open.target = "_blank";
      open.rel = "noopener";
      open.setAttribute("aria-label", "Open in Google Chat (opens in a new tab)");
      const disconnect = el("button", "link-inline", "Disconnect Google");
      disconnect.type = "button";
      disconnect.addEventListener("click", () => {
        Store.remove("googleConnected");
        drawConnect();
      });
      foot.append(open, disconnect);
      panel.replaceChildren(log, form, error, foot, note);
      log.scrollTop = log.scrollHeight;
    }

    if (Store.get("googleConnected", false)) load();
    else drawConnect();
    return panel;
  }

  /** Officer edits from the Officer Hub's profile checklist (demo: saved in this browser). */
  function clubProfile(club) {
    const edits = Store.get(`profile:${club.id}`, {});
    return { description: edits.description || club.description, email: edits.email || "", meeting: edits.meeting || "", social: edits.social || {} };
  }

  // Social links: officers add them in the Officer Hub; placeholders show until they do.
  const SOCIAL = [
    { key: "instagram", label: "Instagram" },
    { key: "tiktok", label: "TikTok" },
    { key: "discord", label: "Discord" },
    { key: "website", label: "Website" },
  ];

  function socialLinks(social = {}) {
    const ul = el("ul", "social-links");
    for (const s of SOCIAL) {
      const li = el("li");
      if (social[s.key]) {
        const a = el("a", "side-link", s.label);
        a.href = social[s.key];
        a.target = "_blank";
        a.rel = "noopener";
        a.setAttribute("aria-label", `${s.label} (opens in a new tab)`);
        li.append(a);
      } else {
        li.append(el("span", "muted-text", `[${s.label}]`));
      }
      ul.append(li);
    }
    return ul;
  }

  /** Everything shown about a club, shared by the quick-view pop-up and the full club page. */
  function clubView(club, { page = false } = {}) {
    const stats = db.clubStats(club.id);
    const profile = Auth.currentProfile();
    const mine = profile ? db.membershipsFor(profile.user.id).find((m) => m.clubId === club.id) : null;
    const info = clubProfile(club);

    const cover = clubImage(club, "cover");
    const head = el("div", "dlg-head");
    const logo = el("div", "dlg-logo");
    logo.append(clubImage(club, "logo"));
    const titles = el("div", "dlg-titles");
    const title = el(page ? "h1" : "h2", "dlg-title", club.name);
    if (!page) title.id = "dlg-title";
    titles.append(el("span", "card-category", club.category), title, statusBadge(club));
    head.append(logo, titles);

    const actions = el("div", "dlg-actions");
    const join = el("button", "btn btn-primary", mine ? (mine.status === "pending" ? "Request pending" : `You're a ${mine.roleLabel.toLowerCase()}`) : club.gated ? "Request to join" : "Join club");
    join.type = "button";
    join.disabled = Boolean(mine);
    join.addEventListener("click", () => {
      if (!profile) return openSignIn();
      join.textContent = club.gated ? "Request sent (demo)" : "Joined (demo)";
      join.disabled = true;
    });
    const follow = el("button", "btn btn-secondary", "Follow updates");
    follow.type = "button";
    actions.append(join, follow, messageButton(club));
    if (profile && Auth.canUseOfficerHub(profile.user, club.id)) {
      const manage = el("a", "btn btn-neutral", "Open in Officer Hub");
      manage.href = `officer.html?club=${club.id}`;
      actions.append(manage);
    } else if (profile && Auth.canViewClubReports(profile.user)) {
      const report = el("a", "btn btn-neutral", "View club report");
      report.href = `dashboard.html?club=${club.id}#club-report`;
      actions.append(report);
    }
    if (!page) {
      const full = el("a", "btn btn-neutral", "Open full page");
      full.href = `club.html?id=${club.id}`;
      actions.append(full);
    }

    const statTiles = el("div", "tiles tiles-compact");
    statTiles.append(
      tile("Members", String(stats.members), stats.pending ? `${stats.pending} pending approval` : null),
      tile("Active members", String(stats.activeMembers), "Last 31 days or last 2 events"),
      tile("Avg. attendance", fmt.pct(stats.attendanceRate), stats.avgAttendance === null ? "No events this semester" : `${stats.avgAttendance.toFixed(1)} per event`),
      tile("Retention", fmt.pct(stats.retention), "Returned from last semester"),
    );

    const upcoming = db.upcomingEvents({ clubId: club.id, limit: page ? 6 : 3 });
    const events = el("ul", "event-list");
    events.append(...(upcoming.length ? upcoming.map((ev) => eventRow(ev, { showClub: false, calendar: true })) : [el("li", "event-empty", "No events scheduled yet.")]));
    // Live: also list what officers put directly on the club's Google Calendar (read fresh, not stored).
    const calId = Google.config.clubCalendars?.[club.id];
    if (Google.isLive() && calId && Google.isConnected("calendar")) {
      Google.listEvents(calId, 5)
        .then((items) => {
          for (const it of items) {
            const li = el("li", "event");
            const a = el("a", "side-link", it.title);
            a.href = it.link;
            a.target = "_blank";
            a.rel = "noopener";
            const info = el("div", "event-info");
            info.append(a, el("span", "event-meta", `${fmt.when.format(it.start)}${it.location ? ` · ${it.location}` : ""} · from Google Calendar`));
            li.append(info);
            events.append(li);
          }
        })
        .catch(() => {});
    }

    const m = club.meeting;
    const WEEKDAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
    const meets =
      info.meeting ||
      (upcoming.length ? `${m.everyWeeks === 2 ? "Every other week, " : ""}${WEEKDAYS[m.weekday]} · ${fmt.time.format(new Date(2026, 0, 1, m.hour))} · ${m.building} ${m.room}` : "No regular meetings scheduled");
    const leaders = el("ul", "people");
    leaders.append(
      ...db.clubLeaders(club.id).map((l) => {
        const li = el("li", "person");
        li.append(el("span", "person-name", l.user.name), el("span", "person-role", l.trainingStatus === "pending" ? `${l.roleLabel} · Training pending` : l.roleLabel));
        return li;
      }),
    );
    const rating = stats.rating === null ? "No reviews yet" : `${stats.rating.toFixed(1)} out of 5 · ${stats.reviewCount} ${stats.reviewCount === 1 ? "review" : "reviews"}`;
    const side = el("div", "side-panel");
    for (const [heading, content] of [
      ["Meets", el("p", "", meets)],
      ["Leadership", leaders],
      ["Club details", el("p", "", `${club.type} · ${club.college} · Since ${club.createdAt.getFullYear()} · ${rating}`)],
      ["Club files", clubFilesList(club)],
      ["Follow us", socialLinks(info.social)],
      ["Contact", el("p", "side-link", info.email || "[club email]")],
    ]) {
      const sec = el("div", "side-section");
      sec.append(el("h4", "side-heading", heading), content);
      side.append(sec);
    }

    const content = [
      el("h3", "section-rule h2-detail", "About"),
      el("p", "dlg-desc", info.description || "This club hasn't added a description yet."),
      el("h3", "section-rule h2-detail", "Upcoming events"),
      events,
      el("h3", "section-rule h2-detail", "Club chat"),
      chatPanel(club, profile),
    ];
    return { cover, head, actions, statTiles, content, side };
  }

  /** Quick view in a pop-up; "Open full page" goes to club.html. */
  function openClub(club) {
    const dlg = makeDialog("club-dialog", "dlg-title");
    const v = clubView(club);
    const cover = el("div");
    cover.append(v.cover);
    const body = el("div", "dlg-body");
    body.append(v.head, v.actions, v.statTiles, ...v.content, v.side);
    [...dlg.children].forEach((c) => c.classList.contains("dlg-close") || c.remove());
    dlg.append(cover, body);
    dlg.showModal();
    dlg.scrollTop = 0;
  }

  window.UI = { $, el, fmt, clubImage, badge, statusBadge, tile, sectionHead, clubCard, clubLink, eventRow, googleCalendarUrl, columnChart, downloadCsv, renderChrome, openSignIn, openClub, clubView, rsvpCount, openSearch, SOCIAL, socialLinks, clubProfile, makeDialog, openCalendarConfirm, openMessageOfficers, messageButton, definitionList, resetDialog, downloadIcs, clubFiles, clubFilesList, section, tiles, button, table };
})();
