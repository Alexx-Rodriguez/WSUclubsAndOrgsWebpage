// Guided tour for presenting the demo (Demo mode only). A small card walks through the story,
// switching pages and profiles: find a club → check in → officer sees it → advisor and WSUSA oversight.
(function () {
  const db = window.MockDB;
  const { el, button } = UI;

  const club = db.clubs.find((c) => c.name === "Pre-Law Association at WSU") || db.clubs[0];
  const nextEvent = db.upcomingEvents({ clubId: club.id, limit: 1 })[0];

  const STEPS = [
    { page: "index.html", as: null, title: "Every club in one place", text: "Students land here: search, filter and sort all 291 Weber State clubs, and see what's happening this week. No sign-in needed to browse." },
    { page: `club.html?id=${club.id}`, as: "student", title: "A student finds a club", text: `Leah opens ${club.name}: when it meets, upcoming events with RSVP and Add to calendar, its leaders, and the club chat for members.` },
    nextEvent && { page: `checkin.html?event=${nextEvent.id}&sim=1`, as: "student", title: "Checking in takes one scan", text: "At the meeting, Leah points her phone camera at the QR code. She's signed in with WSU and counted, once per event, only while the event is on." },
    { page: `officer.html?club=${club.id}`, as: "officer", title: "Officers see it live", text: "The president runs the club from the Officer Hub: live check-in headcount, attendance by event, member approvals, a club-profile checklist, files and announcements." },
    { page: `officer.html?club=${club.id}#forms`, as: "officer", title: "Required WSUSA forms", text: "Presidents download WSUSA's required forms and upload completed copies here. If WSUSA rejects one, the reason shows up right on the form so they can fix it and resubmit." },
    { page: "dashboard.html", as: "advisor", title: "Advisors oversee", text: "Faculty advisors get view-only reports for every club, and can assign a new president if a club is left without one." },
    { page: "dashboard.html", as: "admin", title: "WSUSA sees every club", text: "WSUSA reviews new club proposals and every president's required forms (accept or reject with a reason), sees which clubs are inactive or behind, and downloads PDF reports for any club." },
    { page: "network.html", as: "student", title: "Students find their people", text: "Member Connections shows which clubs fellow students share. It's opt-in and off by default, and small groups are hidden to protect privacy." },
    { page: "start-a-club.html", as: "student", title: "Starting a club is guided", text: "One proposal form replaces paperwork: it warns about similar existing clubs, collects founding members and an advisor, and tracks WSUSA review through to the pilot charter." },
  ].filter(Boolean);

  const urlFor = (step) => {
    if (!step.as) return step.page;
    const [path, hash] = step.page.split("#");
    return `${path}${path.includes("?") ? "&" : "?"}as=${step.as}${hash ? `#${hash}` : ""}`;
  };

  function go(i) {
    const step = STEPS[i];
    Store.set("tour", i);
    if (!step.as) Store.remove("profile");
    const target = new URL(urlFor(step), location.href);
    // Same page, different section (#hash): no reload happens, so update the card and scroll ourselves.
    if (target.pathname === location.pathname && target.search === location.search && target.hash) {
      history.replaceState(null, "", target.href);
      document.getElementById(target.hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
      document.getElementById("tour-card")?.remove();
      render();
      return;
    }
    location.href = target.href;
  }

  function start() {
    // Replaying the tour should show a fresh check-in, not "already checked in".
    if (nextEvent) Store.set("myCheckins", Store.get("myCheckins", []).filter((c) => c.eventId !== nextEvent.id));
    go(0);
  }

  function end() {
    Store.remove("tour");
    document.getElementById("tour-card")?.remove();
  }

  function render() {
    const i = Store.get("tour", null);
    if (i === null || !Prefs.demo() || !STEPS[i]) return;
    const step = STEPS[i];
    const card = el("aside", "tour-card");
    card.id = "tour-card";
    card.setAttribute("aria-label", "Guided tour");
    const onPage = location.pathname.endsWith(step.page.split(/[?#]/)[0]);
    card.append(el("p", "eyebrow", `Guided tour · ${i + 1} of ${STEPS.length}`), el("h2", "tour-title", step.title), el("p", "tour-text", step.text));
    const row = el("div", "dlg-actions");
    if (i > 0) row.append(button("Back", "btn-neutral btn-sm", () => go(i - 1)));
    if (!onPage) row.append(button("Show me", "btn-secondary btn-sm", () => go(i)));
    row.append(i < STEPS.length - 1 ? button("Next", "btn-primary btn-sm", () => go(i + 1)) : button("Finish", "btn-primary btn-sm", () => {
      end();
      location.href = "index.html";
    }));
    row.append(button("End tour", "btn-neutral btn-sm", end));
    card.append(row);
    document.body.append(card);
  }

  window.Tour = { start, end };
  render();
})();
