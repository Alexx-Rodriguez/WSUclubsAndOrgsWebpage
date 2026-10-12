const clubs = window.CLUBS || [];
const PAGE = 24;

const state = { q: "", category: "All", hasDesc: false, shown: PAGE };

const $ = (sel) => document.querySelector(sel);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const PHOTO_ICON = (size) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg>`;

/** Mirrors ClubImage: the uploaded image if there is one, otherwise a labelled placeholder. */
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

/** Mirrors StatusBadge. The imported data has no verified status, so every club shows as unverified. */
function statusBadge(club) {
  const tone = club.status === "active" ? "ok" : club.status === "renewal_pending" ? "warn" : "muted";
  const label =
    club.status === "active" ? "Verified active" : club.status === "renewal_pending" ? "Renewal pending" : "Status not yet verified";
  const badge = el("span", `status status-${tone}`);
  badge.innerHTML = `<svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="currentColor"/></svg>`;
  badge.append(club.verifiedTerm ? `${label} · ${club.verifiedTerm}` : label);
  return badge;
}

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
        (!state.hasDesc || c.description) &&
        (!q || `${c.name} ${c.description} ${c.category}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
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

function setCategory(name) {
  state.category = name;
  state.shown = PAGE;
  renderFilters();
  render();
}

function renderChips() {
  $("#chips").replaceChildren(
    ...categoryCounts().map(({ name }) => {
      const chip = el("button", "chip", name);
      chip.type = "button";
      chip.addEventListener("click", () => {
        setCategory(name);
        $("#directory").scrollIntoView({ behavior: "smooth" });
      });
      return chip;
    }),
  );
}

function renderFilters() {
  const items = [{ name: "All", count: clubs.length }, ...categoryCounts()];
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
  $("#result-count").textContent = `${list.length} ${list.length === 1 ? "club" : "clubs"}`;
  $("#empty").hidden = list.length > 0;
  $("#more").hidden = list.length <= state.shown;
}

function renderEvents() {
  // Layout placeholders until the events API exists; no invented event data.
  const rows = Array.from({ length: 3 }, () => {
    const li = el("li", "event");
    const date = el("div", "event-date");
    date.append(el("div", "event-month", "[Mon]"), el("div", "event-day", "[#]"));
    const info = el("div", "event-info");
    info.append(el("span", "event-title", "[Event title]"), el("span", "event-meta", "[Club name] · [Location]"));
    li.append(date, info, el("span", "event-tag", "QR check-in"));
    return li;
  });
  $("#event-list").replaceChildren(...rows);
}

function openClub(club) {
  $("#dlg-cover").replaceChildren(clubImage(club, "cover"));
  $("#dlg-logo").replaceChildren(clubImage(club, "logo"));
  $("#dlg-cat").textContent = club.category;
  $("#dlg-title").textContent = club.name;
  $("#dlg-status").replaceChildren(statusBadge(club));
  $("#dlg-desc").textContent = club.description || "This club hasn't added a description yet.";
  $("#club-dialog").showModal();
}

function setQuery(value) {
  state.q = value;
  state.shown = PAGE;
  render();
}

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
$("#has-desc").addEventListener("change", (e) => {
  state.hasDesc = e.target.checked;
  state.shown = PAGE;
  render();
});
$("#more").addEventListener("click", () => {
  state.shown += PAGE;
  render();
});
$("#club-dialog").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});

renderChips();
renderFilters();
render();
renderEvents();
