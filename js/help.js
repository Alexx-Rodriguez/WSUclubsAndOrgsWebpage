// Help & FAQ: common questions, WSUSA contact details and a "report a problem" form (demo: not sent).
const { $, el, badge, button, definitionList } = UI;
const main = $("#main");
const profile = Auth.currentProfile();

const FAQ = [
  ["How do I join a club?", "Open the club's page and choose Join club. Some clubs approve new members first; you'll see \"Request pending\" until a leader approves you. You can also just show up and check in: that counts as attendance."],
  ["How does check-in work?", "Officers show a QR code at each event. Point your phone's camera at it, sign in with your WSU account the first time, and you're counted. Check-in opens 15 minutes before an event and closes when it ends. You can only check in once per event."],
  ["What makes a club \"active\"?", "A club is active when it held at least 2 events last semester and has at least 8 registered members. New clubs are active during their pilot period, through the end of their first full semester."],
  ["What makes me an \"active\" member?", "You're active in a club if you attended one of its events in the last 31 days, or one of its last two events."],
  ["Who can see which clubs I'm in?", "Only if you turn it on. Member Connections is off by default; you choose whether fellow students can see your clubs, and you can turn it off any time."],
  ["How do I start a club?", "Use the Start a Club page. Fill in the proposal (basics, mission, founding members and advisor, meeting schedule, WSUSA commitments), save drafts as you go, and submit it to WSUSA. A tracker shows where your proposal is."],
  ["I'm a club president. What forms does WSUSA need?", "WSUSA requires a few forms from every club president. Open the Officer Hub, go to WSUSA forms, download each blank form, and upload your completed copy. You'll see whether each one is awaiting review, accepted or rejected (with WSUSA's reason)."],
  ["I'm an officer. Where are my club's tools?", "Officers, vice presidents and presidents get the Officer Hub link in the header: check-in, attendance, members, events, files and announcements."],
  ["Can I add events to my own calendar?", "Yes. Every event has Add to calendar, which works with Google Calendar or downloads a file for Outlook and Apple Calendar."],
];

function band() {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(el("p", "eyebrow", "WSUSA · Help"), el("h1", "page-title", "Help & FAQ"), el("p", "hero-lede", "Answers to common questions, and how to reach WSUSA."));
  b.append(inner);
  return b;
}

function faqSection() {
  const s = UI.section("Frequently asked questions");
  const list = el("div", "faq");
  for (const [q, a] of FAQ) {
    const d = el("details", "faq-item");
    d.append(el("summary", "", q), el("p", "dlg-desc", a));
    list.append(d);
  }
  s.append(list);
  return s;
}

function contactSection() {
  const s = UI.section("Contact WSUSA");
  s.append(
    definitionList([
      ["Email", "[WSUSA contact email]"],
      ["Office", "[WSUSA office location]"],
      ["Hours", "[office hours]"],
      ["Phone", "[WSUSA phone]"],
    ]),
  );
  return s;
}

function reportSection() {
  const s = UI.section("Report a problem");
  const form = el("form", "hub-form");
  form.noValidate = true;
  const kind = el("select", "input");
  kind.id = "report-kind";
  for (const k of ["Something isn't working", "Wrong club information", "Accessibility problem", "Other"]) kind.append(Object.assign(el("option", "", k), { value: k }));
  const text = el("textarea", "input textarea");
  text.id = "report-text";
  text.rows = 4;
  text.maxLength = 1500;
  const email = el("input", "input");
  email.id = "report-email";
  email.type = "email";
  email.value = profile ? profile.user.email : "";
  email.placeholder = "you@mail.weber.edu";
  const f = (label, control, id) => {
    const l = el("label", "field");
    l.htmlFor = id;
    l.append(el("span", "field-label", label), control);
    return l;
  };
  const status = el("p", "assign-result");
  status.setAttribute("role", "status");
  const send = button("Send report", "btn-primary align-start");
  send.type = "submit";
  form.append(f("What's it about?", kind, "report-kind"), f("What happened?", text, "report-text"), f("Your email (for a reply)", email, "report-email"), send, status);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!text.value.trim()) return status.replaceChildren(el("span", "form-error", "Tell us what happened."));
    if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return status.replaceChildren(el("span", "form-error", "That email address doesn't look right."));
    status.replaceChildren(badge("ok", "Thanks! Your report was received (demo: nothing was sent)."));
    form.reset();
    email.value = profile ? profile.user.email : "";
  });
  s.append(form);
  return s;
}

UI.renderChrome("help");
main.append(band(), faqSection(), contactSection(), reportSection());
