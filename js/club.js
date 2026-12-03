// Full club page (club.html?id=27): a shareable link for posters, search results and bookmarks.
const db = window.MockDB;
const { $, el, button } = UI;

const main = $("#main");
const club = db.getClub(Number(new URLSearchParams(location.search).get("id")));

UI.renderChrome("clubs");
if (!club) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  const back = el("a", "btn btn-primary align-start", "Browse all clubs");
  back.href = "index.html#directory";
  inner.append(el("p", "eyebrow", "Club not found"), el("h1", "page-title", "We couldn't find that club"), el("p", "hero-lede", "The link may be old, or the club may have been retired."), back);
  b.append(inner);
  main.append(b);
} else {
  document.title = `${club.name} · Weber State Clubs`;
  const v = UI.clubView(club, { page: true });
  const wrap = el("div", "container club-page");
  const crumbs = el("nav", "crumbs");
  crumbs.setAttribute("aria-label", "Breadcrumb");
  const home = el("a", "", "Clubs");
  home.href = "index.html#directory";
  crumbs.append(home, el("span", "", ` / ${club.category}`));
  const cover = el("div", "club-page-cover");
  cover.append(v.cover);
  const top = el("div", "club-page-head");
  top.append(v.head, v.actions);
  const cols = el("div", "split club-page-cols");
  const mainCol = el("div", "results");
  mainCol.append(v.statTiles, ...v.content);
  const aside = el("aside", "sidebar club-page-side");
  aside.setAttribute("aria-label", "Club information");
  aside.append(v.side);
  cols.append(mainCol, aside);
  wrap.append(crumbs, cover, top, cols);
  main.append(wrap);
}
