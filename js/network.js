// Member Connections: find fellow students and see which clubs you share.
// Sharing is opt-in and OFF by default; only students who turned it on appear. Overlap stats
// hide any group smaller than 3 people (see MockDB.clubOverlap).
const db = window.MockDB;
const { $, el, fmt, badge, button, clubLink } = UI;

const profile = Auth.currentProfile();
const main = $("#main");
const PAGE = 12;

function band(title, lede) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(el("p", "eyebrow", "WSUSA · Member Connections"), el("h1", "page-title", title), el("p", "hero-lede", lede));
  b.append(inner);
  return b;
}

/** A student's sharing choice: their saved toggle in this browser, else the generated default. */
function shares(user) {
  return Store.get(`share:${user.id}`, Boolean(user.sharesClubs));
}

const myClubIds = profile ? new Set(db.memberClubs(profile.user.id).map((m) => m.clubId)) : new Set();

function memberCard(user) {
  const card = el("article", "tile member-card");
  card.append(el("span", "lead-name", user.name), el("span", "muted-text", user.minor ? `${user.major} · Minor in ${user.minor}` : user.major));
  const clubs = db.memberClubs(user.id);
  const mutual = clubs.filter((m) => myClubIds.has(m.clubId));
  if (mutual.length) {
    const more = mutual.length > 1 ? ` and ${mutual.length - 1} more` : "";
    card.append(el("p", "mutual-banner", `You and ${user.first} are both in ${mutual[0].club.name}${more}`));
  }
  const tags = el("ul", "club-tags");
  tags.setAttribute("aria-label", `${user.first}'s clubs`);
  for (const m of clubs.slice(0, 4)) {
    const li = el("li");
    const b = clubLink(m.club);
    b.classList.add("club-tag");
    if (myClubIds.has(m.clubId)) b.classList.add("club-tag-mutual");
    li.append(b);
    tags.append(li);
  }
  if (clubs.length > 4) tags.append(el("li", "muted-text", `+${clubs.length - 4} more`));
  card.append(tags);
  return card;
}

function privacySection() {
  const s = UI.section("Your privacy");
  const toggle = el("label", "check toggle privacy-toggle");
  const box = el("input");
  box.type = "checkbox";
  box.checked = shares(profile.user);
  const text = el("span");
  text.append(el("strong", "", "Allow fellow Weber State students to see clubs I'm in"), el("br"), el("span", "tile-note", "Off by default. Turning it on shows your name, major and clubs on this page to signed-in students. You can turn it off any time."));
  toggle.append(box, text);
  const status = el("p", "assign-result");
  status.setAttribute("role", "status");
  const say = () => status.replaceChildren(box.checked ? badge("ok", "Sharing on: other students can find you here.") : badge("muted", "Sharing off: you don't appear to other students."));
  box.addEventListener("change", () => {
    Store.set(`share:${profile.user.id}`, box.checked);
    say();
  });
  say();
  s.append(toggle, status, el("p", "muted-text", "Demo: this choice is saved in this browser only."));
  return s;
}

function peersSection() {
  const s = UI.section("Find peers");
  const students = db.users.filter((u) => u.role === "student" && u.id !== profile.user.id && shares(u));
  const state = { q: "", mutualOnly: false, shown: PAGE };
  const controls = el("div", "peer-controls");
  const search = el("input", "input");
  search.type = "search";
  search.id = "peer-search";
  search.placeholder = "Name, major, or club";
  search.autocomplete = "off";
  const sLabel = el("label", "field");
  sLabel.htmlFor = "peer-search";
  sLabel.append(el("span", "field-label", "Search"), search);
  const mutual = el("label", "check");
  const mBox = el("input");
  mBox.type = "checkbox";
  mutual.append(mBox, "Only people who share a club with me");
  controls.append(sLabel, mutual);
  const count = el("p", "results-count");
  count.setAttribute("aria-live", "polite");
  const grid = el("div", "grid member-grid");
  const more = button("Show more people", "btn-secondary");
  const moreWrap = el("div", "more");
  moreWrap.append(more);
  s.append(controls, count, grid, moreWrap, el("p", "muted-text", `Only students who turned sharing on appear here (${fmt.num(students.length)} in this demo).`));

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return students.filter((u) => {
      const clubs = db.memberClubs(u.id);
      if (state.mutualOnly && !clubs.some((m) => myClubIds.has(m.clubId))) return false;
      return !q || `${u.name} ${u.major} ${u.minor || ""} ${clubs.map((m) => m.club.name).join(" ")}`.toLowerCase().includes(q);
    });
  }
  function draw() {
    const list = filtered().sort((a, b) => {
      const ma = db.memberClubs(a.id).filter((m) => myClubIds.has(m.clubId)).length;
      const mb = db.memberClubs(b.id).filter((m) => myClubIds.has(m.clubId)).length;
      return mb - ma || a.last.localeCompare(b.last);
    });
    count.textContent = `${fmt.num(list.length)} ${list.length === 1 ? "student" : "students"}`;
    grid.replaceChildren(...list.slice(0, state.shown).map(memberCard));
    more.hidden = list.length <= state.shown;
  }
  let timer;
  search.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = search.value;
      state.shown = PAGE;
      draw();
    }, 150);
  });
  mBox.addEventListener("change", () => {
    state.mutualOnly = mBox.checked;
    state.shown = PAGE;
    draw();
  });
  more.addEventListener("click", () => {
    state.shown += PAGE;
    draw();
  });
  draw();
  return s;
}

function overlapSection() {
  const s = UI.section("Club overlap");
  s.append(el("p", "muted-text", "Pick a club to see which other clubs its members join. Groups under 3 people are hidden to protect privacy."));
  const pick = el("select", "input report-picker");
  pick.id = "overlap-club";
  const option = (c) => Object.assign(el("option", "", c.name), { value: c.id });
  const mine = [...myClubIds].map((id) => db.getClub(id));
  if (mine.length) {
    const g1 = el("optgroup");
    g1.label = "Your clubs";
    g1.append(...mine.map(option));
    const g2 = el("optgroup");
    g2.label = "All clubs";
    g2.append(...[...db.clubs].sort((a, b) => a.name.localeCompare(b.name)).map(option));
    pick.append(g1, g2);
  } else {
    pick.append(...[...db.clubs].sort((a, b) => a.name.localeCompare(b.name)).map(option));
  }
  const label = el("label", "club-switch");
  label.htmlFor = "overlap-club";
  label.append(el("span", "field-label", "Club"), pick);
  const body = el("div", "report-body");
  s.append(label, body);

  function show(id) {
    const club = db.getClub(id);
    const stats = db.clubStats(id);
    const roster = db.memberClubs ? db.users.filter((u) => u.role === "student" && shares(u) && db.memberClubs(u.id).some((m) => m.clubId === id)) : [];
    const overlap = db.clubOverlap(id).slice(0, 6);
    const head = el("div", "report-head");
    head.append(el("h3", "h3-sub", club.name), el("span", "muted-text", `${stats.members} members · ${roster.length} share their profile`));
    const bars = el("ul", "overlap-list");
    bars.setAttribute("aria-label", `Clubs ${club.name} members also join`);
    if (!overlap.length) bars.append(el("li", "muted-text", "Not enough shared members to show overlap for this club."));
    for (const o of overlap) {
      const li = el("li", "overlap-row");
      const pct = Math.round(o.pct * 100);
      const meter = el("span", "overlap-meter");
      meter.setAttribute("aria-hidden", "true");
      const fill = el("span", "overlap-fill");
      fill.style.width = `${Math.max(2, pct)}%`;
      meter.append(fill);
      const text = el("span", "overlap-text");
      text.append(el("strong", "", `${pct}%`), ` also in `, clubLink(o.club));
      li.append(text, meter);
      bars.append(li);
    }
    const rosterTitle = el("h3", "h3-sub", "Members who share their profile");
    const grid = el("div", "grid member-grid");
    grid.append(...(roster.length ? roster.slice(0, 12).map(memberCard) : [el("p", "muted-text", "No members of this club share their profile yet.")]));
    body.replaceChildren(head, bars, rosterTitle, grid);
  }
  pick.addEventListener("change", () => show(Number(pick.value)));
  show(Number(pick.value));
  return s;
}

UI.renderChrome("network");
if (!profile) {
  main.append(band("Find your peers", "See which clubs fellow students are in and discover where your interests overlap. Sign in with your WSU account to use Member Connections."));
  main.querySelector(".hero-inner").append(button("Choose a demo profile", "btn-primary btn-lg align-start", UI.openSignIn));
} else if (profile.user.role !== "student") {
  main.append(band("Member Connections is for students", "Students use this page to find peers in their clubs. Advisors and WSUSA administrators can see club-level numbers in their dashboard reports."));
} else {
  main.append(band("Find your peers", "See which clubs fellow students are in and where your interests overlap. Only students who chose to share appear here."), privacySection(), peersSection(), overlapSection());
}
