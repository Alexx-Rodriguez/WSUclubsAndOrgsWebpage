const db = window.MockDB;
const { $, el, fmt, eventRow } = UI;
const PAGE = 40;

const RANGES = [
  { key: "week", label: "Next 7 days", days: 7 },
  { key: "two", label: "Next 2 weeks", days: 14 },
  { key: "month", label: "Next 30 days", days: 30 },
  { key: "all", label: "All upcoming", days: Infinity },
];

const profile = Auth.currentProfile();
const myClubIds = new Set(profile ? db.membershipsFor(profile.user.id).filter((m) => m.status === "active").map((m) => m.clubId) : []);
const allUpcoming = db.upcomingEvents({ limit: Infinity });
const state = { q: "", range: "two", category: "All", mineOnly: false, shown: PAGE };

function filtered() {
  return filteredBy(state);
}

function filteredBy(state) {
  const q = state.q.trim().toLowerCase();
  const days = RANGES.find((r) => r.key === state.range).days;
  const until = days === Infinity ? Infinity : db.now.getTime() + days * 24 * 60 * 60 * 1000;
  return allUpcoming.filter(
    (ev) =>
      ev.start.getTime() <= until &&
      (state.category === "All" || ev.club.category === state.category) &&
      (!state.mineOnly || myClubIds.has(ev.clubId)) &&
      (!q || `${ev.title} ${ev.club.name} ${ev.building}`.toLowerCase().includes(q)),
  );
}

/** Fill the desktop button list and the phone dropdown from the same items. */
function filterButtons(container, items, isOn, onPick, selectId) {
  const select = $(selectId);
  select.replaceChildren(
    ...items.map(({ key, label, count }) => {
      const o = el("option", "", count === undefined ? label : `${label} (${count})`);
      o.value = key;
      o.selected = isOn(key);
      return o;
    }),
  );
  select.onchange = () => onPick(select.value);
  $(container).replaceChildren(
    ...items.map(({ key, label, count }) => {
      const b = el("button", "filter");
      b.type = "button";
      b.setAttribute("aria-pressed", String(isOn(key)));
      b.append(el("span", "", label));
      if (count !== undefined) b.append(el("span", "count", String(count)));
      b.addEventListener("click", () => onPick(key));
      return b;
    }),
  );
}

function renderFilters() {
  filterButtons("#range-list", RANGES, (k) => k === state.range, (k) => {
    state.range = k;
    state.shown = PAGE;
    renderFilters();
    render();
  }, "#range-select");
  // Category counts follow the selected date range so the numbers match the list.
  const inRange = filteredBy({ ...state, category: "All", q: "", mineOnly: false });
  const counts = inRange.reduce((m, ev) => ((m[ev.club.category] = (m[ev.club.category] || 0) + 1), m), {});
  const cats = [{ key: "All", label: "All", count: inRange.length }, ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]).map((c) => ({ key: c, label: c, count: counts[c] }))];
  filterButtons("#category-list", cats, (k) => k === state.category, (k) => {
    state.category = k;
    state.shown = PAGE;
    renderFilters();
    render();
  }, "#category-select");
}

function render() {
  const list = filtered();
  const shown = list.slice(0, state.shown);
  const groups = new Map();
  for (const ev of shown) {
    const key = ev.start.toDateString();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(ev);
  }
  $("#ev-groups").replaceChildren(
    ...[...groups.values()].map((evs) => {
      const section = el("section", "day-group");
      section.append(el("h2", "day-heading", fmt.longDate.format(evs[0].start)));
      const ul = el("ul", "event-list");
      ul.append(...evs.map((ev) => eventRow(ev, { calendar: true })));
      section.append(ul);
      return section;
    }),
  );
  $("#ev-count").textContent = `${fmt.num(list.length)} ${list.length === 1 ? "event" : "events"}`;
  $("#ev-empty").hidden = list.length > 0;
  $("#ev-more").hidden = list.length <= state.shown;
}

UI.renderChrome("events");
if (profile) $("#mine-wrap").hidden = false;

let timer;
$("#ev-search").addEventListener("input", (e) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    state.q = e.target.value;
    state.shown = PAGE;
    render();
  }, 120);
});
$("#mine-only").addEventListener("change", (e) => {
  state.mineOnly = e.target.checked;
  state.shown = PAGE;
  render();
});
$("#ev-more").addEventListener("click", () => {
  state.shown += PAGE;
  render();
});

renderFilters();
render();
