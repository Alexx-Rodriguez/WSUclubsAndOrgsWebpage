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
const state = { q: "", range: "two", category: "All", mineOnly: false, shown: PAGE, view: "list", day: null, month: new Date(db.now.getFullYear(), db.now.getMonth(), 1) };

function filtered() {
  return filteredBy(state);
}

function filteredBy(state) {
  const q = state.q.trim().toLowerCase();
  const days = RANGES.find((r) => r.key === state.range).days;
  const until = days === Infinity ? Infinity : db.now.getTime() + days * 24 * 60 * 60 * 1000;
  return allUpcoming.filter(
    (ev) =>
      (state.day ? ev.start.toDateString() === state.day : state.view === "month" || ev.start.getTime() <= until) &&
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
    syncView();
  }, "#range-select");
  // Category counts follow the selected date range so the numbers match the list.
  const inRange = filteredBy({ ...state, category: "All", q: "", mineOnly: false });
  const counts = inRange.reduce((m, ev) => ((m[ev.club.category] = (m[ev.club.category] || 0) + 1), m), {});
  const cats = [{ key: "All", label: "All", count: inRange.length }, ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]).map((c) => ({ key: c, label: c, count: counts[c] }))];
  filterButtons("#category-list", cats, (k) => k === state.category, (k) => {
    state.category = k;
    state.shown = PAGE;
    renderFilters();
    syncView();
  }, "#category-select");
}

/** Month grid: how many events (after filters) fall on each day. Picking a day shows that day's list. */
function renderMonth() {
  const box = $("#ev-month");
  box.hidden = state.view !== "month";
  if (state.view !== "month") return;
  const first = state.month;
  const counts = new Map();
  for (const ev of filteredBy({ ...state, day: null })) counts.set(ev.start.toDateString(), (counts.get(ev.start.toDateString()) || 0) + 1);
  const head = el("div", "month-head");
  const prev = el("button", "btn btn-neutral btn-sm", "← Previous");
  prev.type = "button";
  prev.disabled = first <= new Date(db.now.getFullYear(), db.now.getMonth(), 1);
  prev.addEventListener("click", () => {
    state.month = new Date(first.getFullYear(), first.getMonth() - 1, 1);
    renderMonth();
  });
  const next = el("button", "btn btn-neutral btn-sm", "Next →");
  next.type = "button";
  next.addEventListener("click", () => {
    state.month = new Date(first.getFullYear(), first.getMonth() + 1, 1);
    renderMonth();
  });
  head.append(prev, el("h2", "day-heading", first.toLocaleDateString("en-US", { month: "long", year: "numeric" })), next);
  const grid = el("div", "month-grid");
  grid.setAttribute("role", "grid");
  for (const d of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) grid.append(el("span", "month-dow", d));
  for (let i = 0; i < first.getDay(); i++) grid.append(el("span", "month-cell month-blank"));
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const date = new Date(first.getFullYear(), first.getMonth(), day);
    const n = counts.get(date.toDateString()) || 0;
    const cell = el("button", `month-cell${n ? "" : " month-empty"}${date.toDateString() === db.now.toDateString() ? " month-today" : ""}`);
    cell.type = "button";
    cell.disabled = !n;
    cell.append(el("span", "month-day", String(day)), el("span", "month-count", n ? `${n} ${n === 1 ? "event" : "events"}` : ""));
    cell.setAttribute("aria-label", `${fmt.longDate.format(date)}: ${n} events`);
    cell.addEventListener("click", () => {
      state.day = date.toDateString();
      state.view = "list";
      state.shown = PAGE;
      syncView();
    });
    grid.append(cell);
  }
  box.replaceChildren(head, grid);
  const monthTotal = [...counts].filter(([d]) => new Date(d).getMonth() === first.getMonth() && new Date(d).getFullYear() === first.getFullYear()).reduce((n, [, c]) => n + c, 0);
  $("#ev-count").textContent = `${fmt.num(monthTotal)} events in ${first.toLocaleDateString("en-US", { month: "long" })}`;
}

function syncView() {
  render();
  $("#view-list").setAttribute("aria-pressed", String(state.view === "list"));
  $("#view-month").setAttribute("aria-pressed", String(state.view === "month"));
  $("#ev-groups").hidden = state.view !== "list";
  $("#ev-more").parentElement.hidden = state.view !== "list";
  const chip = $("#day-filter");
  chip.hidden = !state.day || state.view !== "list";
  if (state.day) {
    const clear = el("button", "link-inline", "Show all days");
    clear.type = "button";
    clear.addEventListener("click", () => {
      state.day = null;
      syncView();
    });
    chip.replaceChildren(`Showing ${fmt.longDate.format(new Date(state.day))}. `, clear);
  }
  renderMonth();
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
    syncView();
  }, 120);
});
$("#mine-only").addEventListener("change", (e) => {
  state.mineOnly = e.target.checked;
  state.shown = PAGE;
  syncView();
});
$("#ev-more").addEventListener("click", () => {
  state.shown += PAGE;
  render();
});

$("#view-list").addEventListener("click", () => {
  state.view = "list";
  syncView();
});
$("#view-month").addEventListener("click", () => {
  state.view = "month";
  state.day = null;
  syncView();
});

renderFilters();
syncView();
