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
    const src = variant === "logo" ? club.logoUrl : club.imageUrl;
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
    const card = el("button", "card");
    card.type = "button";
    const body = el("div", "card-body");
    body.append(el("span", "card-category", club.category), el("span", "card-title", club.name));
    const blurb = el("span", "card-blurb", club.description || "This club hasn't added a description yet.");
    if (!club.description) blurb.classList.add("missing");
    const status = el("span", "card-status");
    status.append(statusBadge(club));
    body.append(blurb, status);
    card.append(clubImage(club), body);
    card.addEventListener("click", () => openClub(club));
    return card;
  }

  function clubLink(club) {
    const link = el("button", "link-inline", club.name);
    link.type = "button";
    link.addEventListener("click", () => openClub(club));
    return link;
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
      const add = el("a", "btn btn-neutral btn-sm", "Google Calendar");
      add.href = googleCalendarUrl(ev);
      add.target = "_blank";
      add.rel = "noopener";
      add.setAttribute("aria-label", `Add ${ev.title} to Google Calendar (opens in a new tab)`);
      const ics = el("button", "btn btn-neutral btn-sm", ".ics");
      ics.type = "button";
      ics.setAttribute("aria-label", `Download ${ev.title} as a calendar file for Outlook or Apple Calendar`);
      ics.addEventListener("click", () => downloadIcs(ev));
      actions.append(add, ics);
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
    panel.append(group("Theme", "pref-theme", Prefs.THEMES, Prefs.theme(), "theme"), group("Text size", "pref-size", Prefs.SIZES, Prefs.size(), "size"));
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
      ["clubs", "index.html#directory", "Find a club"],
      ["events", "events.html", "Events"],
      ["start", "index.html#start", "Start a club"],
    ];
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
      account.append(el("span", "acct-full", `${profile.user.first} · ${profile.roleLabel.replace(/ \(.*\)/, "")}`), el("span", "acct-short", profile.user.first));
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
    menu.append(" Menu");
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
    actions.append(account, menu);
    row.append(brand, nav, actions);
    header.replaceChildren(row);

    const notice = el("div", "demo-notice");
    notice.setAttribute("role", "note");
    const inner = el("div", "container");
    inner.append(el("strong", "", "Demo data. "), "Club names are real; people, events, attendance, roles and reviews are made up for this mockup.");
    notice.append(inner);
    header.after(notice);

    const footer = $("#site-footer");
    footer.className = "site-footer";
    const frow = el("div", "container footer-row");
    frow.append(el("span", "", "Weber State University · WSUSA"), el("span", "", "Questions? [WSUSA contact email]"));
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

  function openSignIn() {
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
      b.addEventListener("click", () => Auth.signIn(p.key));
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
   * Club chat (demo of the pinned Google Chat integration). Every club member can read it.
   * Connect Google once (remembered); messages load fresh each time the page opens and are never saved.
   */
  function chatPanel(club, profile) {
    const panel = el("div", "chat-panel");
    const note = el("p", "muted-text", "Demo: messages are made up, load fresh each time, and nothing you type is sent or saved.");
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
      setTimeout(drawChat, 500); // stands in for the live fetch on page open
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

    function drawChat() {
      const log = el("ul", "chat-log");
      log.setAttribute("role", "log");
      log.setAttribute("aria-label", `${club.name} Google Chat, recent messages`);
      const msgs = db.clubChat(club.id);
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
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        log.append(message({ text, at: new Date() }, true)); // shown on this page only, never saved
        input.value = "";
        log.scrollTop = log.scrollHeight;
      });

      const foot = el("div", "chat-foot");
      const open = el("a", "side-link", "Open in Google Chat");
      open.href = "https://chat.google.com/";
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
      panel.replaceChildren(log, form, foot, note);
      log.scrollTop = log.scrollHeight;
    }

    if (Store.get("googleConnected", false)) load();
    else drawConnect();
    return panel;
  }

  function openClub(club) {
    const dlg = makeDialog("club-dialog", "dlg-title");
    const stats = db.clubStats(club.id);
    const profile = Auth.currentProfile();
    const mine = profile ? db.membershipsFor(profile.user.id).find((m) => m.clubId === club.id) : null;

    const cover = el("div");
    cover.append(clubImage(club, "cover"));
    const body = el("div", "dlg-body");
    const head = el("div", "dlg-head");
    const logo = el("div", "dlg-logo");
    logo.append(clubImage(club, "logo"));
    const titles = el("div", "dlg-titles");
    const title = el("h2", "dlg-title", club.name);
    title.id = "dlg-title";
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
    actions.append(join, follow);
    if (profile && Auth.canUseOfficerHub(profile.user, club.id)) {
      const manage = el("a", "btn btn-neutral", "Open in Officer Hub");
      manage.href = `officer.html?club=${club.id}`;
      actions.append(manage);
    } else if (profile && Auth.canViewClubReports(profile.user)) {
      const report = el("a", "btn btn-neutral", "View club report");
      report.href = `dashboard.html?club=${club.id}#club-report`;
      actions.append(report);
    }

    const tiles = el("div", "tiles tiles-compact");
    tiles.append(
      tile("Members", String(stats.members), stats.pending ? `${stats.pending} pending approval` : null),
      tile("Active members", String(stats.activeMembers), "Last 31 days or last 2 events"),
      tile("Avg. attendance", fmt.pct(stats.attendanceRate), stats.avgAttendance === null ? "No events this semester" : `${stats.avgAttendance.toFixed(1)} per event`),
      tile("Retention", fmt.pct(stats.retention), "Returned from last semester"),
    );

    const upcoming = db.upcomingEvents({ clubId: club.id, limit: 3 });
    const events = el("ul", "event-list");
    events.append(...(upcoming.length ? upcoming.map((ev) => eventRow(ev, { showClub: false, calendar: true })) : [el("li", "event-empty", "No events scheduled yet.")]));

    const m = club.meeting;
    const WEEKDAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
    const meets = upcoming.length
      ? `${m.everyWeeks === 2 ? "Every other week, " : ""}${WEEKDAYS[m.weekday]} · ${fmt.time.format(new Date(2026, 0, 1, m.hour))} · ${m.building} ${m.room}`
      : "No regular meetings scheduled";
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
      ["Contact", el("p", "side-link", "[club email]")],
    ]) {
      const s = el("div", "side-section");
      s.append(el("h4", "side-heading", heading), content);
      side.append(s);
    }

    body.append(
      head,
      actions,
      tiles,
      el("h3", "section-rule h2-detail", "About"),
      el("p", "dlg-desc", club.description || "This club hasn't added a description yet."),
      el("h3", "section-rule h2-detail", "Upcoming events"),
      events,
      el("h3", "section-rule h2-detail", "Club chat"),
      chatPanel(club, profile),
      side,
    );
    [...dlg.children].forEach((c) => c.classList.contains("dlg-close") || c.remove());
    dlg.append(cover, body);
    dlg.showModal();
    dlg.scrollTop = 0;
  }

  window.UI = { $, el, fmt, clubImage, badge, statusBadge, tile, sectionHead, clubCard, clubLink, eventRow, googleCalendarUrl, columnChart, downloadCsv, renderChrome, openSignIn, openClub, makeDialog, downloadIcs, clubFiles, clubFilesList, section, tiles, button, table };
})();
