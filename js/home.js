const db = window.MockDB;
const { $, el, fmt, tile, clubCard, eventRow } = UI;
const clubs = db.clubs;
const PAGE = 12;

const state = { q: "", category: "All", activeOnly: false, hasDesc: false, sort: "az", type: "", college: "", day: "", shown: PAGE };
const SORTS = {
  az: ["Sorted A–Z", (a, b) => a.name.localeCompare(b.name)],
  active: ["Most active members first", (a, b) => db.clubStats(b.id).activeMembers - db.clubStats(a.id).activeMembers],
  rating: ["Highest rated first", (a, b) => (db.clubStats(b.id).rating ?? 0) - (db.clubStats(a.id).rating ?? 0)],
  members: ["Most members first", (a, b) => db.clubStats(b.id).members - db.clubStats(a.id).members],
  newest: ["Newest first", (a, b) => b.createdAt - a.createdAt],
};

function categoryCounts() {
  const counts = clubs.reduce((m, c) => ((m[c.category] = (m[c.category] || 0) + 1), m), {});
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .map((name) => ({ name, count: counts[name] }));
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  return clubs
    .filter(
      (c) =>
        (state.category === "All" || c.category === state.category) &&
        (!state.activeOnly || db.clubStatus(c.id).status !== "inactive") &&
        (!state.hasDesc || c.description) &&
        (!state.type || c.type === state.type) &&
        (!state.college || c.college === state.college) &&
        (!state.day || (c.meeting.weekday === Number(state.day) && db.upcomingEvents({ clubId: c.id, limit: 1 }).length > 0)) &&
        (!q || `${c.name} ${c.description} ${c.category} ${c.college}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => SORTS[state.sort][1](a, b) || a.name.localeCompare(b.name));
}

function setCategory(name) {
  state.category = name;
  state.shown = PAGE;
  renderFilters();
  render();
}

function renderComingUp() {
  $("#coming-up").replaceChildren(...db.upcomingEvents({ limit: 4 }).map((ev) => eventRow(ev, { compact: true })));
}

function renderGlance() {
  const o = db.overview();
  $("#glance-term").textContent = o.term;
  $("#glance").replaceChildren(
    tile("Active clubs", String(o.active), `of ${clubs.length} registered`, "ok"),
    tile("In pilot period", String(o.pilot), "New clubs, active by default"),
    tile("Check-ins this semester", fmt.num(o.checkIns), "QR check-ins at club events"),
    tile("Students checking in", fmt.num(o.students), "Attended at least one event"),
  );
}

function renderFilters() {
  const items = [{ name: "All", count: clubs.length }, ...categoryCounts()];
  // Phones get a dropdown; desktop keeps the list. Both drive the same state.
  const select = $("#category-select");
  select.replaceChildren(
    ...items.map(({ name, count }) => {
      const o = el("option", "", `${name} (${count})`);
      o.value = name;
      o.selected = name === state.category;
      return o;
    }),
  );
  $("#filter-list").replaceChildren(
    ...items.map(({ name, count }) => {
      const b = el("button", "filter");
      b.type = "button";
      b.setAttribute("aria-pressed", String(name === state.category));
      b.append(el("span", "", name), el("span", "count", String(count)));
      b.addEventListener("click", () => setCategory(name));
      return b;
    }),
  );
}

function render() {
  const list = filtered();
  $("#grid").replaceChildren(...list.slice(0, state.shown).map(clubCard));
  $("#sort-label").textContent = SORTS[state.sort][0];
  $("#result-count").textContent = `${list.length} ${list.length === 1 ? "club" : "clubs"}`;
  $("#empty").hidden = list.length > 0;
  $("#more").hidden = list.length <= state.shown;
}

function setQuery(value) {
  state.q = value;
  state.shown = PAGE;
  render();
}

UI.renderChrome("clubs");
document.querySelectorAll("[data-count]").forEach((node) => (node.textContent = clubs.length));

let timer;
$("#dir-search").addEventListener("input", (e) => {
  clearTimeout(timer);
  timer = setTimeout(() => setQuery(e.target.value), 120);
});
$("#hero-search").addEventListener("submit", (e) => {
  e.preventDefault();
  const value = $("#home-search").value;
  $("#dir-search").value = value;
  setQuery(value);
  $("#directory").scrollIntoView({ behavior: "smooth" });
});
$("#active-only").addEventListener("change", (e) => {
  state.activeOnly = e.target.checked;
  state.shown = PAGE;
  render();
});
$("#has-desc").addEventListener("change", (e) => {
  state.hasDesc = e.target.checked;
  state.shown = PAGE;
  render();
});
$("#more").addEventListener("click", () => {
  state.shown += PAGE;
  render();
});
$("#try-signin").addEventListener("click", UI.openSignIn);
$("#category-select").addEventListener("change", (e) => setCategory(e.target.value));
const colleges = [...new Set(clubs.map((c) => c.college))].sort();
$("#college-select").append(...colleges.map((c) => Object.assign(el("option", "", c), { value: c })));
for (const [id, keyName] of [["#sort-select", "sort"], ["#type-select", "type"], ["#college-select", "college"], ["#day-select", "day"]]) {
  $(id).addEventListener("change", (e) => {
    state[keyName] = e.target.value;
    state.shown = PAGE;
    render();
  });
}

renderComingUp();
renderGlance();
renderFilters();
render();
