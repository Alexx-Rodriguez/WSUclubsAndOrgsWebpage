// Start a Club at Weber State: proposal lifecycle tracker + a 5-section proposal form.
// Drafts load automatically for the signed-in student (demo: saved in this browser). Submitting
// moves the proposal to WSUSA review; in Demo mode, buttons simulate WSUSA's decision.
const db = window.MockDB;
const { $, el, fmt, badge, button } = UI;

const profile = Auth.currentProfile();
const main = $("#main");

const CATEGORIES = [...new Set(db.clubs.map((c) => c.category))].sort();
const UNITS = ["University-wide", "Independent", ...db.colleges];
const TYPES = ["Registered", "Sponsored", "Affiliate"];
const ROLES = ["President", "Vice President", "Treasurer", "Secretary", "Founding Member"];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const BUILDINGS = [...new Set(db.events.map((e) => e.building))].sort();
const STUDENT_EMAIL = /^[^\s@]+@mail\.weber\.edu$/i;
const STAFF_EMAIL = /^[^\s@]+@weber\.edu$/i;
const STATUS = {
  draft: { label: "Draft in Progress", tone: "muted" },
  review: { label: "Waiting for WSUSA Review", tone: "muted" },
  changes: { label: "Changes Requested", tone: "warn" },
  approved: { label: "Charter Approved", tone: "ok" },
};

const key = profile ? `clubProposal:${profile.user.id}` : null;
function blankProposal() {
  return {
    status: "draft",
    savedAt: null,
    submittedAt: null,
    basics: { name: "", category: CATEGORIES[0], unit: UNITS[0], type: "Registered" },
    mission: { statement: "", audience: "", activities: "" },
    members: [
      { name: profile?.user.name ?? "", email: profile?.user.email ?? "", role: "President" },
      { name: "", email: "", role: "Vice President" },
    ],
    advisor: { name: "", email: "", department: "", agreed: false },
    meetings: { weekday: "Tuesday", time: "18:00", building: "" },
    events: ["", "", ""],
    commitments: { openMembership: false, conduct: false, training: false },
  };
}
let proposal = key ? { ...blankProposal(), ...Store.get(key, {}) } : blankProposal();
const persist = () => key && Store.set(key, proposal);

// ---------- Rules: what counts as complete ----------
function errors(p) {
  const list = [];
  const add = (field, msg) => list.push({ field, msg });
  if (!p.basics.name.trim()) add("club-name", "Enter a proposed club name.");
  if (!p.mission.statement.trim()) add("mission", "Write a mission statement.");
  p.members.forEach((m, i) => {
    if (!m.name.trim()) add(`member-name-${i}`, `Founding member ${i + 1}: enter a name.`);
    if (!STUDENT_EMAIL.test(m.email.trim())) add(`member-email-${i}`, `Founding member ${i + 1}: use a WSU student email ending in @mail.weber.edu.`);
  });
  if (!p.members.some((m) => m.role === "President")) add("member-role-0", "Name one founding member as President.");
  if (!p.advisor.name.trim()) add("advisor-name", "Enter your advisor's name.");
  if (!STAFF_EMAIL.test(p.advisor.email.trim())) add("advisor-email", "Advisor email must be a faculty or staff address ending in @weber.edu.");
  if (!p.advisor.agreed) add("advisor-agreed", "Confirm your advisor agreed to mentor the club.");
  if (!p.commitments.openMembership) add("commit-open", "Agree to the open membership commitment.");
  if (!p.commitments.conduct) add("commit-conduct", "Agree to follow the WSU Code of Conduct.");
  if (!p.commitments.training) add("commit-training", "Agree to the officer training commitment.");
  return list;
}

const drafted = (p) => Boolean(p.basics.name.trim() && p.mission.statement.trim());
const advisorVerified = (p) => Boolean(p.advisor.name.trim() && STAFF_EMAIL.test(p.advisor.email.trim()) && p.advisor.agreed);

/** Existing clubs whose names look like the proposed one (3+ characters typed). */
function similarClubs(name) {
  const q = name.trim().toLowerCase();
  if (q.length < 3) return [];
  const STOP = new Set(["the", "of", "at", "and", "club", "society", "association", "student", "students", "wsu", "weber", "state"]);
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));
  const scored = db.clubs
    .map((c) => {
      const n = c.name.toLowerCase();
      const hits = words.filter((w) => n.includes(w)).length;
      return { c, score: n.includes(q) ? 10 : hits };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));
  // Only the closest matches: if some clubs share 2+ words, don't list ones that share just one.
  const best = scored[0]?.score ?? 0;
  return scored.filter((x) => x.score >= Math.min(best, 2)).slice(0, 5).map((x) => x.c);
}

// ---------- Header band ----------
function band() {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(
    el("p", "eyebrow", "WSUSA · New Club Registration"),
    el("h1", "page-title", "Start a Club at Weber State"),
    el("p", "hero-lede", "Propose a new student organization in one place: describe your club, add your founding members and faculty advisor, and send it to WSUSA for review. Approved clubs start right away in their pilot period."),
  );
  b.append(inner);
  return b;
}

// ---------- Rules & requirements (WSUSA policy details are placeholders until WSUSA provides them) ----------
function rulesSection() {
  const s = UI.section("Rules & requirements");
  const intro = el("p", "muted-text", "Read these before you start. Bracketed items are waiting on official WSUSA policy.");
  const rules = [
    ["Founding members", "At least [minimum per WSUSA policy] currently enrolled WSU students, including a president. Founders use their @mail.weber.edu email."],
    ["Faculty or staff advisor", "A current WSU faculty or staff member (@weber.edu) who agrees to mentor the club. Advisors can see the club's reports and step in if the club loses its president."],
    ["A distinct purpose", "Your mission shouldn't duplicate an existing club. The form shows similar clubs as you type; WSUSA may suggest joining one instead."],
    ["Open membership", "Membership is open to all eligible WSU students. Clubs may require approval to join, but not exclude students for protected reasons."],
    ["Officer training", "Officers complete WSUSA Officer Training within 30 days of chartering. New officers show as \"training pending\" until they finish."],
    ["Pilot period", "Approved clubs are active through their first full semester. After that, staying active takes at least 2 events a semester and 8 registered members."],
    ["Constitution", "Clubs adopt a constitution and bylaws: [WSUSA template] or your own (custom ones get an extra review)."],
    ["Review time", "WSUSA reviews proposals within [typical review time]. If changes are needed, you'll get notes and can resubmit."],
  ];
  const grid = el("div", "rules-grid");
  for (const [title, text] of rules) {
    const card = el("div", "rule-card");
    card.append(el("strong", "", title), el("p", "muted-text", text));
    grid.append(card);
  }
  const more = el("p", "muted-text");
  const help = el("a", "side-link", "Questions? See Help & FAQ");
  help.href = "help.html";
  more.append(help);
  s.append(intro, grid, more);
  return s;
}

// ---------- Lifecycle tracker ----------
const tracker = el("section", "container dash-section");
function drawTracker() {
  const p = proposal;
  const card = el("div", "proposal-card");
  const head = el("div", "proposal-head");
  const title = el("h2", "proposal-title", p.basics.name.trim() || "Your new club");
  title.id = "proposal-title";
  head.append(el("span", "tile-label", "Club proposal"), title, badge(STATUS[p.status].tone, STATUS[p.status].label));
  if (p.savedAt && p.status === "draft") head.append(el("span", "tile-note", `Draft saved ${fmt.when.format(new Date(p.savedAt))}`));
  if (p.submittedAt && p.status !== "draft") head.append(el("span", "tile-note", `Submitted ${fmt.when.format(new Date(p.submittedAt))}`));

  const stages = [
    ["Proposal Drafted", "Name and mission written", drafted(p)],
    ["Advisor Verified", "A WSU faculty or staff member agreed to mentor", advisorVerified(p)],
    ["WSUSA Review", p.status === "review" ? "In review now" : p.status === "changes" ? "Changes requested" : "WSUSA checks the proposal", p.status === "approved"],
    ["Pilot Charter", p.status === "approved" ? `Active through ${db.config.semesters[3].name}` : "Your club goes live in its pilot period", p.status === "approved"],
  ];
  const grid = el("ol", "milestones");
  grid.setAttribute("aria-label", "Proposal milestones");
  stages.forEach(([name, note, done], i) => {
    const current = !done && (i === 0 || stages[i - 1][2]);
    const li = el("li", `milestone${done ? " is-done" : current ? " is-current" : ""}`);
    const mark = el("span", "milestone-mark", done ? "✓" : String(i + 1));
    mark.setAttribute("aria-hidden", "true");
    li.append(mark, el("strong", "", `${i + 1}. ${name}`), el("span", "tile-note", note), el("span", "sr-only", done ? "Complete" : current ? "Current step" : "Not started"));
    grid.append(li);
  });
  card.append(head, grid);

  if (p.status === "changes") {
    const banner = el("div", "warn-banner");
    banner.setAttribute("role", "alert");
    banner.append(el("strong", "", "WSUSA requested changes. "), "Please confirm your advisor has agreed to mentor the club and check your founding member count ([minimum per WSUSA policy]), then submit again.");
    if (p.feedback) banner.append(el("p", "feedback-quote", `WSUSA's notes: “${p.feedback}”`));
    card.append(banner);
  }
  if (p.status === "approved") card.append(el("p", "info-box", "Congratulations! Your club appears in the directory and can start running events. Complete WSUSA officer training within 30 days."));

  if (Prefs.demo() && (p.status === "review" || p.status === "changes")) {
    const demo = el("div", "dlg-actions");
    demo.append(
      el("span", "muted-text", "Demo: simulate WSUSA's decision"),
      button("Request changes", "btn-neutral btn-sm", () => setStatus("changes")),
      button("Approve charter", "btn-secondary btn-sm", () => setStatus("approved")),
    );
    card.append(demo);
  }
  if (Prefs.demo() && p.status !== "draft") card.append(button("Demo: start over", "btn-neutral btn-sm align-start", () => {
    proposal = blankProposal();
    persist();
    drawAll();
  }));
  tracker.replaceChildren(card);
}

function setStatus(status) {
  proposal.status = status;
  persist();
  drawAll();
}

// ---------- Form ----------
const formSection = el("section", "container dash-section");

function input(type, value, attrs = {}) {
  const i = el("input", "input");
  i.type = type;
  i.value = value ?? "";
  Object.assign(i, attrs);
  return i;
}

function select(options, value, id) {
  const s = el("select", "input");
  s.id = id;
  for (const o of options) s.append(Object.assign(el("option", "", o), { value: o, selected: o === value }));
  return s;
}

function field(label, control, { note, required } = {}) {
  const f = el("label", "field");
  f.htmlFor = control.id;
  const l = el("span", "field-label", label);
  if (required) l.append(el("span", "required-mark", " (required)"));
  f.append(l, control);
  if (note) f.append(el("span", "tile-note", note));
  return f;
}

function check(id, label, checked, onChange, note) {
  const l = el("label", "check toggle");
  const i = input("checkbox", "", { id, checked });
  i.className = ""; // a real checkbox, not a full-width text field
  i.addEventListener("change", () => onChange(i.checked));
  const t = el("span");
  t.append(el("strong", "", label));
  if (note) t.append(el("br"), el("span", "tile-note", note));
  l.append(i, t);
  return l;
}

function section(n, title) {
  const fs = el("fieldset", "form-section");
  fs.append(el("legend", "h3-sub", `${n}. ${title}`));
  return fs;
}

function drawForm() {
  const p = proposal;
  const locked = p.status === "review" || p.status === "approved";
  const form = el("form", "proposal-form");
  form.noValidate = true;
  form.setAttribute("aria-labelledby", "proposal-title");
  const summary = el("div", "form-errors");
  summary.setAttribute("role", "alert");
  summary.tabIndex = -1;
  summary.hidden = true;
  const all = el("fieldset", "form-all");
  all.disabled = locked;

  // 1. The Basics
  const s1 = section(1, "The Basics");
  const name = input("text", p.basics.name, { id: "club-name", maxLength: 80, autocomplete: "off" });
  const dupes = el("div", "dupe-box");
  dupes.setAttribute("aria-live", "polite");
  const drawDupes = () => {
    const similar = similarClubs(name.value);
    dupes.replaceChildren();
    if (!similar.length) return;
    const box = el("div", "warn-banner");
    box.append(el("strong", "", "Similar clubs already exist. "), "Check that your mission is distinct, or consider joining one of these:");
    const ul = el("ul", "dupe-list");
    for (const c of similar) {
      const a = el("a", "", c.name);
      a.href = `club.html?id=${c.id}`;
      a.target = "_blank";
      a.rel = "noopener";
      const li = el("li");
      li.append(a, el("span", "muted-text", ` · ${c.category}`));
      ul.append(li);
    }
    box.append(ul);
    dupes.append(box);
  };
  name.addEventListener("input", () => {
    p.basics.name = name.value;
    drawDupes();
    $("#proposal-title").textContent = name.value.trim() || "Your new club";
  });
  const category = select(CATEGORIES, p.basics.category, "club-category");
  category.addEventListener("change", () => (p.basics.category = category.value));
  const unit = select(UNITS, p.basics.unit, "club-unit");
  unit.addEventListener("change", () => (p.basics.unit = unit.value));
  const type = select(TYPES, p.basics.type, "club-type");
  type.addEventListener("change", () => (p.basics.type = type.value));
  const g1 = el("div", "form-grid");
  g1.append(field("Category", category), field("Affiliated college or unit", unit), field("Organization type", type, { note: "Sponsored clubs are backed by a department" }));
  s1.append(field("Proposed club name", name, { required: true }), dupes, g1);
  drawDupes();

  // 2. Mission & Activities
  const s2 = section(2, "Mission & Activities");
  const mission = el("textarea", "input textarea");
  mission.id = "mission";
  mission.rows = 3;
  mission.maxLength = 800;
  mission.value = p.mission.statement;
  mission.addEventListener("input", () => (p.mission.statement = mission.value));
  const audience = input("text", p.mission.audience, { id: "audience", maxLength: 160, placeholder: "e.g. Students interested in law school" });
  audience.addEventListener("input", () => (p.mission.audience = audience.value));
  const activities = input("text", p.mission.activities, { id: "activities", maxLength: 200, placeholder: "e.g. Speaker nights, LSAT study groups, courthouse visits" });
  activities.addEventListener("input", () => (p.mission.activities = activities.value));
  s2.append(field("Mission statement", mission, { required: true, note: "What the club is for, in two or three sentences" }), field("Target student audience", audience), field("Primary planned activities", activities));

  // 3. Founding Members & Advisor
  const s3 = section(3, "Founding Members & Advisor");
  const list = el("div", "member-list");
  const drawMembers = () => {
    list.replaceChildren(
      ...p.members.map((m, i) => {
        const row = el("div", "member-row");
        const mName = input("text", m.name, { id: `member-name-${i}`, maxLength: 80 });
        mName.addEventListener("input", () => (m.name = mName.value));
        const mEmail = input("email", m.email, { id: `member-email-${i}`, placeholder: "name@mail.weber.edu" });
        mEmail.addEventListener("input", () => (m.email = mEmail.value));
        const mRole = select(ROLES, m.role, `member-role-${i}`);
        mRole.addEventListener("change", () => (m.role = mRole.value));
        row.append(field(`Member ${i + 1} name`, mName), field("WSU email", mEmail), field("Role", mRole));
        if (p.members.length > 1) {
          const remove = button("Remove", "btn-neutral btn-sm member-remove", () => {
            p.members.splice(i, 1);
            drawMembers();
          });
          remove.setAttribute("aria-label", `Remove founding member ${i + 1}`);
          row.append(remove);
        }
        return row;
      }),
    );
  };
  drawMembers();
  const addMember = button("Add member", "btn-secondary btn-sm align-start", () => {
    p.members.push({ name: "", email: "", role: "Founding Member" });
    drawMembers();
    $(`#member-name-${p.members.length - 1}`)?.focus();
  });
  const count = el("p", "muted-text", `WSUSA requires [minimum per WSUSA policy] founding members.`);
  const advisorName = input("text", p.advisor.name, { id: "advisor-name", maxLength: 80, placeholder: "Dr. Jane Doe" });
  advisorName.addEventListener("input", () => {
    p.advisor.name = advisorName.value;
    drawTracker();
  });
  const advisorEmail = input("email", p.advisor.email, { id: "advisor-email", placeholder: "name@weber.edu" });
  advisorEmail.addEventListener("input", () => {
    p.advisor.email = advisorEmail.value;
    drawTracker();
  });
  const advisorDept = input("text", p.advisor.department, { id: "advisor-dept", maxLength: 100, placeholder: "e.g. Political Science" });
  advisorDept.addEventListener("input", () => (p.advisor.department = advisorDept.value));
  const g3 = el("div", "form-grid");
  g3.append(field("Advisor name", advisorName, { required: true }), field("Advisor WSU email", advisorEmail, { required: true, note: "Faculty and staff addresses end in @weber.edu" }), field("Department", advisorDept));
  s3.append(
    el("h4", "field-label", "Founding student members"),
    list,
    addMember,
    count,
    el("h4", "field-label section-sub", "Faculty or staff advisor"),
    g3,
    check("advisor-agreed", "My advisor has agreed to mentor this club", p.advisor.agreed, (v) => {
      p.advisor.agreed = v;
      drawTracker();
    }, "Required. WSUSA confirms this with your advisor by email."),
  );

  // 4. Meeting Schedule & First 3 Events
  const s4 = section(4, "Meeting Schedule & First 3 Events");
  const weekday = select(WEEKDAYS, p.meetings.weekday, "meet-day");
  weekday.addEventListener("change", () => (p.meetings.weekday = weekday.value));
  const time = input("time", p.meetings.time, { id: "meet-time" });
  time.addEventListener("input", () => (p.meetings.time = time.value));
  const building = input("text", p.meetings.building, { id: "meet-building", placeholder: "e.g. Shepherd Union 210" });
  building.setAttribute("list", "building-list");
  building.addEventListener("input", () => (p.meetings.building = building.value));
  const datalist = el("datalist");
  datalist.id = "building-list";
  datalist.append(...BUILDINGS.map((b) => Object.assign(el("option"), { value: b })));
  const g4 = el("div", "form-grid");
  g4.append(field("Meeting weekday", weekday), field("Meeting time", time), field("Preferred building and room", building), datalist);
  const ev = el("div", "form-grid");
  p.events.forEach((v, i) => {
    const e = input("text", v, { id: `first-event-${i}`, maxLength: 100, placeholder: ["e.g. Welcome mixer", "e.g. Guest speaker night", "e.g. Service project"][i] });
    e.addEventListener("input", () => (p.events[i] = e.value));
    ev.append(field(`Event ${i + 1}`, e));
  });
  s4.append(g4, el("h4", "field-label section-sub", "First 3 events for the campus calendar"), ev);

  // 5. WSUSA Policy Commitments
  const s5 = section(5, "WSUSA Policy Commitments");
  s5.append(
    check("commit-open", "Open membership", p.commitments.openMembership, (v) => (p.commitments.openMembership = v), "Required. Membership is open to all eligible WSU students."),
    check("commit-conduct", "WSU Code of Conduct", p.commitments.conduct, (v) => (p.commitments.conduct = v), "Required. Our club and its events will follow WSU conduct policies."),
    check("commit-training", "Officer certification", p.commitments.training, (v) => (p.commitments.training = v), "Required. Our officers will complete WSUSA Officer Training within 30 days of chartering."),
  );

  all.append(s1, s2, s3, s4, s5);

  // Actions
  const status = el("p", "assign-result");
  status.setAttribute("role", "status");
  const actions = el("div", "dlg-actions proposal-actions");
  const save = button("Save Draft", "btn-secondary", () => {
    p.savedAt = new Date().toISOString();
    persist();
    drawTracker();
    status.replaceChildren(badge("ok", `Draft saved ${fmt.time.format(new Date())}. It will be here when you come back.`));
  });
  const submit = button(p.status === "changes" ? "Resubmit to WSUSA" : "Submit Proposal to WSUSA", "btn-primary");
  submit.type = "submit";
  save.disabled = submit.disabled = locked;
  actions.append(save, submit);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const errs = errors(p);
    if (errs.length) {
      const ul = el("ul");
      for (const err of errs) {
        const a = el("a", "", err.msg);
        a.href = `#${err.field}`;
        a.addEventListener("click", (evt) => {
          evt.preventDefault();
          $(`#${err.field}`)?.focus();
        });
        const li = el("li");
        li.append(a);
        ul.append(li);
      }
      summary.replaceChildren(el("strong", "", `Please fix ${errs.length} ${errs.length === 1 ? "thing" : "things"} before submitting:`), ul);
      summary.hidden = false;
      summary.focus();
      return;
    }
    summary.hidden = true;
    p.status = "review";
    p.feedback = "";
    p.submittedAt = new Date().toISOString();
    persist();
    drawAll();
    tracker.scrollIntoView({ behavior: "smooth" });
  });

  const intro = locked
    ? el("p", "info-box", p.status === "review" ? "Your proposal is with WSUSA. You can't edit it during review; you'll be notified if changes are needed. Questions: [WSUSA contact email]." : "Your charter is approved. Edit your club's details from the Officer Hub.")
    : el("p", "muted-text", "Fields marked required must be filled before you submit. Save a draft any time.");
  form.append(summary, intro, all, actions, status, el("p", "muted-text", "Demo: drafts are saved in this browser only and nothing is sent to WSUSA."));
  formSection.replaceChildren(UI.sectionHead("Club proposal"), form);
}

function drawAll() {
  drawTracker();
  drawForm();
}

UI.renderChrome("start");
main.append(band(), rulesSection());
if (!profile) {
  const s = UI.section("Start your proposal");
  s.append(el("p", "muted-text", "Sign in with your WSU account to start a proposal. Your draft saves as you go, so you can come back later."), button("Choose a demo profile", "btn-primary align-start", UI.openSignIn));
  main.append(s);
} else if (profile.user.role !== "student") {
  const s = UI.section("Start your proposal");
  s.append(el("p", "muted-text", "Club proposals are started by students. Faculty and staff confirm they'll advise when a student lists them."));
  main.append(s);
} else {
  main.append(tracker, formSection);
  drawAll();
}
