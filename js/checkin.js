// Student check-in: the page the event QR code opens (checkin.html?event=e123).
// Rules: signed in with WSU, one check-in per student per event, open only from 15 minutes before
// the start until the end. Gated clubs: the check-in counts, but membership stays pending.
// Demo: check-ins are saved in this browser; Demo mode can pretend it's event time (&sim=1).
const db = window.MockDB;
const { $, el, fmt, badge, button } = UI;

const params = new URLSearchParams(location.search);
const profile = Auth.currentProfile();
const main = $("#main");
const event = db.events.find((e) => e.id === params.get("event"));
const simulate = Prefs.demo() && params.get("sim") === "1";
const OPENS_BEFORE_MIN = 15;

function card(eyebrow, title, lines = [], tone) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner checkin-page");
  const box = el("div", `checkin-card${tone ? ` checkin-${tone}` : ""}`);
  box.append(el("p", "eyebrow", eyebrow), el("h1", "page-title", title), ...lines);
  inner.append(box);
  b.append(inner);
  main.append(b);
  return box;
}

function eventSummary(ev) {
  return el("p", "hero-lede", `${ev.title} · ${ev.club.name} · ${fmt.when.format(ev.start)} · ${ev.building} ${ev.room}`);
}

function link(text, href, cls = "btn btn-secondary") {
  const a = el("a", cls, text);
  a.href = href;
  return a;
}

UI.renderChrome("events");

if (!event) {
  card("Check-in", "We don't recognize this check-in code", [el("p", "hero-lede", "The QR code may be from an old event. Ask an officer to show the code for today's event."), link("See upcoming events", "events.html")], "warn");
} else {
  const ev = { ...event, club: db.getClub(event.clubId) };
  const opens = new Date(ev.start.getTime() - OPENS_BEFORE_MIN * 60 * 1000);
  const now = simulate ? new Date(ev.start.getTime() + 5 * 60 * 1000) : db.now;
  const actions = el("div", "dlg-actions");

  if (!profile) {
    const signIn = button("Sign in with WSU", "btn-primary btn-lg", () => UI.openSignIn({ returnTo: location.href }));
    card("Check in", "Sign in to check in", [eventSummary(ev), el("p", "muted-text", "Use your WSU account. You only need to do this once on this phone."), signIn]);
  } else if (profile.user.role !== "student") {
    card("Check in", "Check-in is for students", [eventSummary(ev), el("p", "hero-lede", "Faculty advisors and WSUSA staff don't check in. You can see attendance in your dashboard's club reports."), link("Go to dashboard", "dashboard.html")]);
  } else if (now < opens) {
    const lines = [eventSummary(ev), el("p", "hero-lede", `Check-in opens at ${fmt.time.format(opens)} on ${fmt.longDate.format(opens)}, 15 minutes before the event starts.`)];
    if (Prefs.demo()) lines.push(link("Demo: pretend it's event time", `${location.pathname}?event=${ev.id}&sim=1`, "btn btn-primary align-start"));
    lines.push(link("Add it to your calendar", `club.html?id=${ev.clubId}`, "btn btn-neutral align-start"));
    card("Check in", "This event hasn't started yet", lines, "warn");
  } else if (now > ev.end) {
    card("Check in", "Check-in has closed", [eventSummary(ev), el("p", "hero-lede", `Check-in closed when the event ended at ${fmt.time.format(ev.end)}. If you were there, ask an officer to add you.`), link("See the club's next events", `club.html?id=${ev.clubId}`)], "warn");
  } else {
    const saved = Store.get("myCheckins", []);
    const earlier = db.checkIns.find((c) => c.eventId === ev.id && c.userId === profile.user.id) || saved.find((c) => c.eventId === ev.id);
    if (earlier) {
      card("Check in", "You're already checked in", [eventSummary(ev), el("p", "hero-lede", `You checked in at ${fmt.time.format(new Date(earlier.at))}. You only need to check in once per event.`), link("Open the club page", `club.html?id=${ev.clubId}`)], "ok");
    } else {
      // Record the check-in (demo: this browser), then explain what it means for membership.
      const at = new Date(Math.min(now, ev.end));
      saved.push({ eventId: ev.id, clubId: ev.clubId, at: at.toISOString() });
      Store.set("myCheckins", saved);
      const membership = db.membershipsFor(profile.user.id).find((m) => m.clubId === ev.clubId);
      let note;
      if (membership?.status === "active") note = badge("ok", "Counts toward your attendance in this club.");
      else if (membership?.status === "pending" || ev.club.gated) note = badge("warn", "Counted as attendance. Your membership is pending until club leaders approve it.");
      else note = badge("ok", `Welcome! You're now a member of ${ev.club.name}.`);
      const attended = db.studentClubSummary(profile.user.id).find((m) => m.clubId === ev.clubId)?.attendedThisTerm ?? 0;
      actions.append(link("Open the club page", `club.html?id=${ev.clubId}`, "btn btn-primary"), link("Your dashboard", "dashboard.html"));
      card(
        "Checked in",
        "You're checked in",
        [
          eventSummary(ev),
          el("p", "checkin-time", `Checked in at ${fmt.time.format(at)}${simulate ? " (demo time)" : ""}`),
          note,
          el("p", "muted-text", `This semester at ${ev.club.name}: ${attended + 1} ${attended + 1 === 1 ? "event" : "events"} attended.`),
          actions,
        ],
        "ok",
      );
    }
  }
}
