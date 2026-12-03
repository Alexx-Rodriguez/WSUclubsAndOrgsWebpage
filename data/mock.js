// Fake data for the WSUSA demo. Club names come from data/clubs.js; every person,
// event, check-in, role and review below is generated. Same seed = same data every load.
(function () {
  const SOURCE = window.CLUBS || [];
  const NOW = new Date();
  const DAY = 24 * 60 * 60 * 1000;

  // Rules agreed for the platform. Admin-configurable later; fixed here for the demo.
  const CONFIG = {
    studentActiveDays: 31, // attended any event in the last N days...
    studentLastEvents: 2, // ...OR one of the club's last N events
    clubMinEvents: 2, // events held in the last completed semester
    clubMinMembers: 8, // registered members (not required during the pilot period)
    reviewMinEvents: 3, // events attended before a student may review a club
    // Semester dates are placeholders until WSUSA confirms the academic calendar.
    semesters: [
      { name: "Fall 2025", start: "2025-08-25", end: "2025-12-12" },
      { name: "Spring 2026", start: "2026-01-12", end: "2026-05-01" },
      { name: "Fall 2026", start: "2026-08-24", end: "2026-12-11" },
      { name: "Spring 2027", start: "2027-01-11", end: "2027-04-30" },
    ].map((s) => ({ ...s, start: new Date(`${s.start}T00:00:00`), end: new Date(`${s.end}T23:59:59`) })),
  };

  // Seeded random numbers (mulberry32) so the demo never changes between loads.
  let seed = 20261022;
  function rand() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const chance = (p) => rand() < p;
  // Calendar-day math, so clock times survive daylight-saving changes.
  const addDays = (date, n) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, date.getHours(), date.getMinutes(), date.getSeconds());

  const FIRST = ["Ava", "Liam", "Sofia", "Noah", "Emma", "Mateo", "Olivia", "Ethan", "Mia", "Lucas", "Isabella", "Mason", "Amelia", "Logan", "Harper", "Elijah", "Evelyn", "James", "Abigail", "Benjamin", "Ella", "Henry", "Camila", "Jackson", "Aria", "Daniel", "Scarlett", "Samuel", "Grace", "David", "Chloe", "Joseph", "Lily", "Carter", "Nora", "Owen", "Zoey", "Wyatt", "Hannah", "Jack", "Layla", "Luke", "Riley", "Gabriel", "Leah", "Anthony", "Aubrey", "Isaac", "Savannah", "Dylan", "Brooklyn", "Leo", "Stella", "Julian", "Lucy", "Ezra", "Paisley", "Aaron", "Kai", "Maya"];
  const LAST = ["Anderson", "Baker", "Castillo", "Davis", "Evans", "Flores", "Garcia", "Hansen", "Ito", "Jensen", "Kim", "Larsen", "Martinez", "Nguyen", "Olsen", "Peterson", "Quintana", "Ramirez", "Smith", "Tanaka", "Underwood", "Valdez", "Walker", "Young", "Zamora", "Allen", "Brooks", "Christensen", "Diaz", "Ellis", "Fisher", "Gomez", "Harris", "Jackson", "Lopez", "Morales", "Nielsen", "Ortiz", "Patel", "Reyes", "Sanchez", "Thompson", "Vargas", "White", "Wilson", "Chen", "Hernandez", "Johnson", "Lee", "Moore"];
  const MAJORS = ["Computer Science", "Nursing", "Business Administration", "Psychology", "Accounting", "Mechanical Engineering", "Criminal Justice", "Elementary Education", "Biology", "Communication", "Graphic Design", "Exercise Science", "Information Systems", "Social Work", "Chemistry", "History", "Music", "Theatre Arts", "Marketing", "Construction Management", "Physics", "English", "Spanish", "Respiratory Therapy", "Geography", "Economics"];
  const COLLEGES = [
    "Goddard School of Business & Economics",
    "College of Engineering, Applied Science & Technology",
    "Dumke College of Health Professions",
    "Lindquist College of Arts & Humanities",
    "College of Science",
    "College of Social & Behavioral Sciences",
    "Moyes College of Education",
  ];
  const BUILDINGS = ["Shepherd Union", "Stewart Library", "Tracy Hall", "Elizabeth Hall", "Lindquist Hall", "Wattis Business Building", "Kimball Visual Arts Center", "Browning Center", "Social Science Building", "Swenson Gym"];
  const TITLES = {
    "Academic & Professional": ["General meeting", "Guest speaker night", "Resume workshop", "Study session", "Industry panel"],
    "Cultural & Identity": ["General meeting", "Culture night", "Potluck social", "Movie night", "Language table"],
    "Arts & Performance": ["Rehearsal", "Open studio", "Showcase prep", "Workshop", "Jam session"],
    "Politics & Advocacy": ["General meeting", "Debate night", "Voter registration drive", "Speaker event", "Letter-writing night"],
    "Honor Society": ["Chapter meeting", "Initiation", "Study night", "Service project", "Speaker event"],
    "Service & Wellness": ["General meeting", "Volunteer shift", "Fundraiser", "Wellness walk", "Service day"],
    "Recreation & Games": ["Game night", "Open play", "Tournament", "Practice", "Social"],
    "Faith & Spirituality": ["Weekly gathering", "Study group", "Service night", "Dinner social", "Retreat planning"],
  };
  const OFFICER_TITLES = ["Treasurer", "Secretary", "Events Chair", "Marketing Chair"];
  const REVIEW_TEXT = [
    "Welcoming group, I felt included from the first meeting.",
    "Well organized and the officers actually reply to messages.",
    "Great events, though meetings sometimes run long.",
    "Good way to meet people in my major.",
    "Fun club. Wish they met more often.",
    "",
  ];

  function person(id, domain, extra) {
    const first = pick(FIRST);
    const last = pick(LAST);
    // Demo addresses say "demo" so they can't be mistaken for (or match) real WSU accounts. Same random draw as before.
    return { id, first, last, name: `${first} ${last}`, email: `${first}.${last}.demo${int(10, 99)}@${domain}`.toLowerCase(), ...extra };
  }

  // People
  const users = [];
  for (let i = 1; i <= 4000; i++) {
    const minor = chance(0.3) ? pick(MAJORS) : null;
    users.push(person(`s${i}`, "mail.weber.edu", { role: "student", major: pick(MAJORS), minor, classYear: int(2026, 2030) }));
  }
  for (let i = 1; i <= 120; i++) users.push(person(`f${i}`, "weber.edu", { role: "advisor", college: pick(COLLEGES) }));
  users.push(person("a1", "weber.edu", { role: "admin", office: "WSUSA" }));
  users.push(person("a2", "weber.edu", { role: "admin", office: "WSUSA" }));
  users.push(person("sys1", "weber.edu", { role: "system_admin", office: "WSUSA" }));
  const students = users.filter((u) => u.role === "student");
  const advisors = users.filter((u) => u.role === "advisor");

  // Clubs: real names, generated details. Health tiers make the status rules visible in the demo.
  const clubs = SOURCE.map((src) => {
    const roll = rand();
    const health = roll < 0.68 ? "healthy" : roll < 0.83 ? "fading" : roll < 0.93 ? "dormant" : "new";
    const typeRoll = rand();
    const type = typeRoll < 0.6 ? "Registered" : typeRoll < 0.85 ? "Sponsored" : "Affiliate";
    const group = src.group || src.category; // original draft category: keeps the generated data stable
    const broad = ["Academic & Professional", "Honor Society"].includes(group);
    const college = group === "Arts & Performance" ? COLLEGES[3] : broad || chance(0.3) ? pick(COLLEGES) : chance(0.5) ? "University-wide" : "Independent";
    const createdAt = health === "new" ? addDays(new Date("2026-09-01T00:00:00"), int(0, 40)) : addDays(new Date("2026-01-01T00:00:00"), -int(400, 3000));
    return {
      id: src.id,
      name: src.name,
      description: src.description,
      category: src.category,
      group,
      type,
      college,
      department: type === "Sponsored" ? `[Department]` : null,
      gated: chance(0.1),
      health,
      createdAt,
      engagement: health === "healthy" ? 0.55 + rand() * 0.4 : 0.25 + rand() * 0.3,
      meeting: {
        weekday: int(1, 4),
        hour: int(11, 19),
        everyWeeks: chance(0.6) ? 1 : 2,
        offsetWeek: chance(0.5), // every-other-week clubs don't all meet the same weeks
        building: pick(BUILDINGS),
        room: int(110, 420),
      },
    };
  });

  // Memberships (role history included): role is member | officer | vp | president | advisor.
  const memberships = [];
  let membershipId = 0;
  function addMembership(fields) {
    const m = { id: `m${++membershipId}`, status: "active", title: null, trainingStatus: null, trainingDue: null, end: null, ...fields };
    memberships.push(m);
    return m;
  }
  for (const club of clubs) {
    const size = club.health === "dormant" ? int(2, 9) : club.health === "new" ? int(6, 18) : int(8, 65);
    const picked = new Set();
    while (picked.size < size + 3) picked.add(students[Math.floor(rand() * students.length)]);
    const pool = [...picked];
    const joinFloor = club.createdAt > new Date("2025-08-01") ? club.createdAt : new Date("2025-08-01T00:00:00");
    const span = Math.max(1, Math.floor((NOW - joinFloor) / DAY));
    pool.slice(0, size).forEach((u, i) => {
      const role = i === 0 ? "president" : i === 1 ? "vp" : i < 2 + int(1, 3) && i < 5 ? "officer" : "member";
      const leader = role !== "member";
      const pendingTraining = leader && chance(0.05);
      addMembership({
        userId: u.id,
        clubId: club.id,
        role,
        title: role === "officer" ? OFFICER_TITLES[(i - 2) % OFFICER_TITLES.length] : null,
        start: addDays(joinFloor, leader ? 0 : int(0, span - 1)),
        trainingStatus: leader ? (pendingTraining ? "pending" : "complete") : null,
        trainingDue: pendingTraining ? addDays(NOW, int(7, 30)) : null,
        propensity: 0.3 + rand() * 0.7,
        stopsAt: chance(0.25) ? addDays(joinFloor, int(0, span)) : null,
      });
    });
    if (club.gated) pool.slice(size, size + 2).forEach((u) => addMembership({ userId: u.id, clubId: club.id, role: "member", status: "pending", start: addDays(NOW, -int(1, 10)) }));
    if (club.health !== "new") {
      const prev = pool[size + 2];
      if (prev) addMembership({ userId: prev.id, clubId: club.id, role: "president", status: "alumni", start: new Date("2025-08-25T00:00:00"), end: new Date("2026-05-01T00:00:00") });
    }
    addMembership({ userId: pick(advisors).id, clubId: club.id, role: "advisor", start: club.createdAt });
  }

  // Real students cluster (Pre-Med members also join Pre-Dental). Each club gets two "sister" clubs in
  // its category, and some members join those too. Separate generator, so earlier data is unchanged.
  let affSeed = 4242;
  const affRand = () => {
    affSeed = (affSeed * 1103515245 + 12345) % 2147483648;
    return affSeed / 2147483648;
  };
  const byCategory = new Map();
  for (const c of clubs) {
    if (!byCategory.has(c.group)) byCategory.set(c.group, []);
    byCategory.get(c.group).push(c);
  }
  const memberSnapshot = memberships.filter((m) => m.role === "member" && m.status === "active");
  const joined = new Set(memberships.map((m) => `${m.userId}|${m.clubId}`));
  const sisters = new Map(
    clubs.map((c) => {
      const pool = byCategory.get(c.group).filter((x) => x.id !== c.id && x.health !== "dormant");
      return [c.id, [pool[Math.floor(affRand() * pool.length)], pool[Math.floor(affRand() * pool.length)]].filter(Boolean)];
    }),
  );
  for (const m of memberSnapshot) {
    sisters.get(m.clubId).forEach((sister, i) => {
      const key = `${m.userId}|${sister.id}`;
      if (joined.has(key) || affRand() > (i === 0 ? 0.3 : 0.15)) return;
      joined.add(key);
      addMembership({ userId: m.userId, clubId: sister.id, role: "member", start: m.start, propensity: 0.3 + affRand() * 0.7, stopsAt: null });
    });
  }

  // Events: each club's regular meeting through Spring and Fall 2026, plus occasional specials.
  const events = [];
  let eventId = 0;
  for (const club of clubs) {
    const titles = TITLES[club.group] || TITLES["Academic & Professional"];
    const terms = club.health === "new" ? [CONFIG.semesters[2]] : club.health === "dormant" ? [] : [CONFIG.semesters[1], CONFIG.semesters[2]];
    for (const term of terms) {
      let day = new Date(Math.max(term.start, club.createdAt));
      while (day.getDay() !== club.meeting.weekday) day = addDays(day, 1);
      if (club.meeting.everyWeeks === 2 && club.meeting.offsetWeek) day = addDays(day, 7);
      let n = 0;
      for (; day <= term.end; day = addDays(day, 7 * club.meeting.everyWeeks), n++) {
        // Fading clubs meet sporadically in spring, then stop a few weeks into fall.
        if (club.health === "fading" && term === CONFIG.semesters[2] && n > 3) break;
        if (club.health === "fading" && n > 3 && chance(0.6)) continue;
        const start = new Date(day);
        start.setHours(club.meeting.hour, chance(0.3) ? 30 : 0, 0, 0);
        const special = n % 4 === 3;
        events.push({
          id: `e${++eventId}`,
          clubId: club.id,
          title: special ? pick(titles.slice(1)) : titles[0],
          start,
          end: new Date(start.getTime() + (special ? 120 : 60) * 60 * 1000),
          building: club.meeting.building,
          room: special ? int(110, 420) : club.meeting.room,
          recurring: !special,
        });
      }
    }
  }
  events.sort((a, b) => a.start - b.start);

  // Check-ins for past events only, one per student per event.
  const checkIns = [];
  const membersByClub = groupBy(memberships.filter((m) => m.role !== "advisor" && m.status === "active"), "clubId");
  const clubById = new Map(clubs.map((c) => [c.id, c]));
  for (const ev of events) {
    if (ev.start > NOW) continue;
    const club = clubById.get(ev.clubId);
    for (const m of membersByClub.get(ev.clubId) || []) {
      if (m.start > ev.start || (m.stopsAt && m.stopsAt < ev.start)) continue;
      if (chance(Math.min(0.95, club.engagement * m.propensity * (m.role === "member" ? 1.3 : 2)))) {
        checkIns.push({ eventId: ev.id, userId: m.userId, at: new Date(Math.min(NOW, ev.start.getTime() + int(0, 15) * 60 * 1000)) });
      }
    }
  }

  // Reviews: only from students with enough attended events at that club.
  const eventById = new Map(events.map((e) => [e.id, e]));
  const attendedCount = new Map();
  for (const ci of checkIns) {
    const key = `${ci.userId}|${eventById.get(ci.eventId).clubId}`;
    attendedCount.set(key, (attendedCount.get(key) || 0) + 1);
  }
  const reviews = [];
  for (const [key, count] of attendedCount) {
    if (count < CONFIG.reviewMinEvents || !chance(0.25)) continue;
    const [userId, clubId] = key.split("|");
    const club = clubById.get(Number(clubId));
    const stars = Math.max(1, Math.min(5, Math.round(3 + club.engagement * 2.5 + (rand() - 0.5) * 2)));
    reviews.push({ userId, clubId: club.id, stars, text: pick(REVIEW_TEXT), createdAt: addDays(NOW, -int(1, 200)) });
  }

  // Indexes
  function groupBy(list, key) {
    const map = new Map();
    for (const item of list) {
      const k = item[key];
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(item);
    }
    return map;
  }
  const userById = new Map(users.map((u) => [u.id, u]));
  const eventsByClub = groupBy(events, "clubId");
  const checkInsByEvent = groupBy(checkIns, "eventId");
  const checkInsByUser = groupBy(checkIns, "userId");
  const membershipsByClub = groupBy(memberships, "clubId");
  const reviewsByClub = groupBy(reviews, "clubId");

  // Rules
  const semesterAt = (date) => CONFIG.semesters.find((s) => date >= s.start && date <= s.end) || null;
  const lastCompletedSemester = () => [...CONFIG.semesters].reverse().find((s) => s.end < NOW) || null;
  const previousSemester = (term) => CONFIG.semesters[CONFIG.semesters.indexOf(term) - 1] || null;

  /** Pilot period: active until the end of the first full semester after the club was created. */
  function pilotEnd(club) {
    const first = CONFIG.semesters.find((s) => s.start >= club.createdAt);
    return first ? first.end : null;
  }

  function pastEvents(clubId) {
    return (eventsByClub.get(clubId) || []).filter((e) => e.start <= NOW);
  }

  function registeredMembers(clubId) {
    return (membershipsByClub.get(clubId) || []).filter((m) => m.status === "active" && m.role !== "advisor");
  }

  /** Student is active in a club: attended in the last 31 days OR one of the club's last two events. */
  function isStudentActive(userId, clubId) {
    const past = pastEvents(clubId);
    const recentCutoff = addDays(NOW, -CONFIG.studentActiveDays);
    const lastIds = new Set(past.slice(-CONFIG.studentLastEvents).map((e) => e.id));
    return (checkInsByUser.get(userId) || []).some((ci) => {
      const ev = eventById.get(ci.eventId);
      return ev.clubId === clubId && (ev.start >= recentCutoff || lastIds.has(ev.id));
    });
  }

  const statusCache = new Map();
  /** Club status: "pilot" during the pilot period, else "active" or "inactive" by the event and member minimums. */
  function clubStatus(clubId) {
    if (statusCache.has(clubId)) return statusCache.get(clubId);
    const club = clubById.get(clubId);
    const end = pilotEnd(club);
    let result;
    if (end && NOW <= end) {
      result = { status: "pilot", label: "Pilot period", detail: `through ${semesterAt(end)?.name ?? "next term"}` };
    } else {
      const term = lastCompletedSemester();
      const held = term ? pastEvents(clubId).filter((e) => e.start >= term.start && e.start <= term.end).length : 0;
      const ok = held >= CONFIG.clubMinEvents && registeredMembers(clubId).length >= CONFIG.clubMinMembers;
      const current = semesterAt(NOW) || term;
      result = ok ? { status: "active", label: "Active", detail: current?.name ?? "" } : { status: "inactive", label: "Inactive", detail: "" };
    }
    statusCache.set(clubId, result);
    return result;
  }

  const statsCache = new Map();
  function clubStats(clubId) {
    if (statsCache.has(clubId)) return statsCache.get(clubId);
    const members = registeredMembers(clubId);
    const term = semesterAt(NOW) || lastCompletedSemester();
    const termEvents = term ? pastEvents(clubId).filter((e) => e.start >= term.start) : [];
    const attendees = (list) => new Set(list.flatMap((e) => (checkInsByEvent.get(e.id) || []).map((ci) => ci.userId)));
    const avgAttendance = termEvents.length
      ? termEvents.reduce((sum, e) => sum + (checkInsByEvent.get(e.id) || []).length, 0) / termEvents.length
      : null;
    const prev = term && previousSemester(term);
    const prevAttendees = prev ? attendees(pastEvents(clubId).filter((e) => e.start >= prev.start && e.start <= prev.end)) : new Set();
    const nowAttendees = attendees(termEvents);
    const retained = [...prevAttendees].filter((id) => nowAttendees.has(id)).length;
    const clubReviews = reviewsByClub.get(clubId) || [];
    const stats = {
      members: members.length,
      activeMembers: members.filter((m) => isStudentActive(m.userId, clubId)).length,
      pending: (membershipsByClub.get(clubId) || []).filter((m) => m.status === "pending").length,
      eventsThisTerm: termEvents.length,
      avgAttendance,
      attendanceRate: avgAttendance !== null && members.length ? avgAttendance / members.length : null,
      retention: prevAttendees.size ? retained / prevAttendees.size : null,
      rating: clubReviews.length ? clubReviews.reduce((s, r) => s + r.stars, 0) / clubReviews.length : null,
      reviewCount: clubReviews.length,
    };
    statsCache.set(clubId, stats);
    return stats;
  }

  const ROLE_ORDER = { president: 0, vp: 1, officer: 2, advisor: 3 };
  const ROLE_LABEL = { president: "President", vp: "Vice President", officer: "Officer", advisor: "Faculty advisor", member: "Member" };
  function clubLeaders(clubId) {
    return (membershipsByClub.get(clubId) || [])
      .filter((m) => m.status === "active" && m.role in ROLE_ORDER)
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role])
      .map((m) => ({ ...m, user: userById.get(m.userId), roleLabel: m.title || ROLE_LABEL[m.role] }));
  }

  function roleHistory(clubId) {
    return (membershipsByClub.get(clubId) || [])
      .filter((m) => m.role !== "member")
      .sort((a, b) => a.start - b.start)
      .map((m) => ({ ...m, user: userById.get(m.userId), roleLabel: m.title || ROLE_LABEL[m.role] }));
  }

  function upcomingEvents({ clubId, limit = 6 } = {}) {
    const list = clubId ? eventsByClub.get(clubId) || [] : events;
    return list.filter((e) => e.start > NOW).slice(0, limit).map((e) => ({ ...e, club: clubById.get(e.clubId) }));
  }

  function studentAttendance(userId) {
    return (checkInsByUser.get(userId) || []).map((ci) => ({ ...ci, event: eventById.get(ci.eventId), club: clubById.get(eventById.get(ci.eventId).clubId) }));
  }

  function overview() {
    const term = semesterAt(NOW) || lastCompletedSemester();
    const counts = { active: 0, pilot: 0, inactive: 0 };
    clubs.forEach((c) => counts[clubStatus(c.id).status]++);
    const termCheckIns = term ? checkIns.filter((ci) => ci.at >= term.start && ci.at <= NOW) : [];
    return { term: term?.name ?? "", ...counts, checkIns: termCheckIns.length, students: new Set(termCheckIns.map((ci) => ci.userId)).size };
  }

  // Per-person and per-club views used by the dashboards
  const membershipsByUser = groupBy(memberships, "userId");
  const currentTerm = () => semesterAt(NOW) || lastCompletedSemester();
  const termPastEvents = (clubId) => {
    const term = currentTerm();
    return term ? pastEvents(clubId).filter((e) => e.start >= term.start) : [];
  };

  /** A person's current (non-alumni) memberships, with the club attached. */
  function membershipsFor(userId) {
    return (membershipsByUser.get(userId) || [])
      .filter((m) => m.status !== "alumni")
      .map((m) => ({ ...m, club: clubById.get(m.clubId), roleLabel: m.title || ROLE_LABEL[m.role] }));
  }

  /** A student's standing in each club they belong to. */
  function studentClubSummary(userId) {
    const term = currentTerm();
    const mine = checkInsByUser.get(userId) || [];
    return membershipsFor(userId)
      .filter((m) => m.role !== "advisor")
      .map((m) => {
        const here = mine.filter((ci) => eventById.get(ci.eventId).clubId === m.clubId);
        const thisTerm = term ? here.filter((ci) => ci.at >= term.start) : [];
        const last = here.reduce((latest, ci) => (!latest || ci.at > latest ? ci.at : latest), null);
        return { ...m, attendedThisTerm: thisTerm.length, attendedTotal: here.length, lastAttended: last, active: m.status === "active" && isStudentActive(userId, m.clubId), canReview: here.length >= CONFIG.reviewMinEvents };
      });
  }

  /** Attendance count for each event this semester, oldest first. */
  function eventAttendance(clubId) {
    return termPastEvents(clubId).map((e) => ({ event: e, count: (checkInsByEvent.get(e.id) || []).length }));
  }

  /** Roster × last N events, for the officer attendance table and CSV export. */
  function attendanceMatrix(clubId, limit = 8) {
    const recent = pastEvents(clubId).slice(-limit);
    const rows = registeredMembers(clubId).map((m) => {
      const marks = recent.map((e) => (checkInsByEvent.get(e.id) || []).some((ci) => ci.userId === m.userId));
      return { user: userById.get(m.userId), roleLabel: m.title || ROLE_LABEL[m.role], marks, attended: marks.filter(Boolean).length, active: isStudentActive(m.userId, clubId) };
    });
    rows.sort((a, b) => b.attended - a.attended || a.user.last.localeCompare(b.user.last));
    return { events: recent, rows };
  }

  function pendingMembers(clubId) {
    return (membershipsByClub.get(clubId) || []).filter((m) => m.status === "pending").map((m) => ({ ...m, user: userById.get(m.userId) }));
  }

  /** Check-ins per week of the current semester, up to today. */
  function weeklyCheckIns() {
    const term = currentTerm();
    if (!term) return [];
    const dayNum = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
    const weeks = Math.floor((dayNum(NOW) - dayNum(term.start)) / 7) + 1;
    const counts = Array.from({ length: weeks }, (_, i) => ({ weekStart: addDays(term.start, i * 7), count: 0 }));
    for (const ci of checkIns) {
      if (ci.at < term.start || ci.at > NOW) continue;
      counts[Math.floor((dayNum(ci.at) - dayNum(term.start)) / 7)].count++;
    }
    return counts;
  }

  /** Leaders whose officer training is still pending. */
  function trainingPending() {
    return memberships
      .filter((m) => m.status === "active" && m.trainingStatus === "pending")
      .map((m) => ({ ...m, user: userById.get(m.userId), club: clubById.get(m.clubId), roleLabel: m.title || ROLE_LABEL[m.role] }))
      .sort((a, b) => a.trainingDue - b.trainingDue);
  }

  // Demo sign-in profiles, picked from the generated people so their dashboards have rich data.
  const healthyActive = clubs.filter((c) => c.health === "healthy" && clubStatus(c.id).status === "active");
  const biggest = (list) => list.sort((a, b) => registeredMembers(b.clubId).length - registeredMembers(a.clubId).length)[0];
  const studentPick = students
    .map((u) => ({ u, mine: membershipsFor(u.id) }))
    // First student (in id order) in 3–4 clubs as a plain member with a solid attendance record.
    // Not "most check-ins": that changes day to day and would swap the demo student.
    .find(({ u, mine }) => mine.length >= 3 && mine.length <= 4 && mine.every((m) => m.role === "member" && m.status === "active") && (checkInsByUser.get(u.id) || []).length >= 12).u;
  const healthyIds = new Set(healthyActive.map((c) => c.id));
  const presidentPick = biggest(memberships.filter((m) => m.role === "president" && m.status === "active" && healthyIds.has(m.clubId) && pendingMembers(m.clubId).length > 0 && membershipsFor(m.userId).length <= 5));
  const advisorPick = advisors
    .map((u) => ({ u, n: membershipsFor(u.id).filter((m) => m.role === "advisor").length }))
    .find(({ n }) => n === 3).u;
  const demoProfiles = [
    { key: "student", userId: studentPick.id, roleLabel: "Student", summary: "A member of several clubs. Sees their clubs, events and own attendance." },
    // The officer profile is a club president: runs the club and completes WSUSA's officer forms.
    { key: "officer", userId: presidentPick.userId, roleLabel: "Club Officer (President)", clubId: presidentPick.clubId, summary: "A student who leads a club: check-in, members, approvals, events and WSUSA forms." },
    { key: "advisor", userId: advisorPick.id, roleLabel: "Faculty Advisor", summary: "View-only reports for every club, and can assign a new president for clubs they advise." },
    { key: "admin", userId: "a1", roleLabel: "WSUSA Administrator", summary: "University-wide analytics, approvals and exports for every club." },
    { key: "system_admin", userId: "sys1", roleLabel: "System Administrator", summary: "Everything an administrator sees, plus platform-wide settings." },
    { key: "demo", userId: "demo1", roleLabel: "Demo / Presenter", summary: "For presenting: guided tour, reset, and one-click views as every role." },
  ];
  // The presenter isn't a real person in the data: no clubs, no attendance. Added without the seeded generator.
  const presenter = { id: "demo1", first: "Presenter", last: "", name: "Demo Presenter", email: "[presenter]", role: "demo" };
  users.push(presenter);
  userById.set(presenter.id, presenter);

  // Sharing on Member Connections is opt-in. A separate seeded generator decides who has opted in,
  // so adding this didn't change any other generated data. Demo profiles start with sharing off.
  let shareSeed = 777;
  const shareRand = () => {
    shareSeed = (shareSeed * 1103515245 + 12345) % 2147483648;
    return shareSeed / 2147483648;
  };
  for (const u of students) u.sharesClubs = shareRand() < 0.4;
  for (const p of demoProfiles) userById.get(p.userId).sharesClubs = false;

  /** A person's active club memberships (advisors excluded), for member cards. */
  function memberClubs(userId) {
    return membershipsFor(userId).filter((m) => m.status === "active" && m.role !== "advisor");
  }

  /** Which other clubs this club's members also belong to. Overlaps under 3 people are hidden for privacy. */
  function clubOverlap(clubId, minShared = 3) {
    const ids = new Set(registeredMembers(clubId).map((m) => m.userId));
    const counts = new Map();
    for (const id of ids) {
      for (const m of memberClubs(id)) {
        if (m.clubId !== clubId) counts.set(m.clubId, (counts.get(m.clubId) || 0) + 1);
      }
    }
    return [...counts]
      .filter(([, n]) => n >= minShared)
      .map(([id, n]) => ({ club: clubById.get(id), shared: n, pct: n / ids.size }))
      .sort((a, b) => b.shared - a.shared);
  }

  /** Club files kept in Google Drive. Links are placeholders until clubs connect real Drive folders. */
  function clubDocs(clubId) {
    const club = clubById.get(clubId);
    return [
      { title: "Constitution & bylaws", kind: "Google Doc", url: null, updated: club.createdAt },
      { title: `Budget ${CONFIG.semesters[2].name}`, kind: "Google Sheet", url: null, updated: addDays(NOW, -21) },
      { title: "Meeting minutes", kind: "Drive folder", url: null, updated: addDays(NOW, -6) },
    ];
  }

  /**
   * Recent messages from the club's Google Chat space (demo). The live site fetches these from the
   * Google Chat API each time the page opens and never stores them; here they're generated per club.
   */
  function clubChat(clubId) {
    let chatSeed = clubId * 9973 + 17;
    const r = () => {
      chatSeed = (chatSeed * 1103515245 + 12345) % 2147483648;
      return chatSeed / 2147483648;
    };
    const roster = registeredMembers(clubId);
    if (!roster.length) return [];
    const leaders = roster.filter((m) => m.role !== "member");
    const pickFrom = (list) => list[Math.floor(r() * list.length)];
    const next = (eventsByClub.get(clubId) || []).find((e) => e.start > NOW);
    const MEMBER_LINES = [
      "Count me in!",
      "Running a few minutes late, save me a seat.",
      "Can someone share the slides from last meeting?",
      "Who else is coming to the next one?",
      "That was a great meeting, thanks everyone.",
      "I can bring snacks next time.",
      "Is this open to people who just joined?",
      "Welcome to all the new members!",
    ];
    const LEADER_LINES = [
      next ? `Reminder: ${next.title} is ${fmtDay(next.start)} in ${next.building} ${next.room}. Don't forget to scan the QR code when you get there.` : "No meeting this week. We'll post the next date soon.",
      "Thanks to everyone who came out last week!",
      "We're looking for volunteers for the next event. Reply here if you can help.",
    ];
    const messages = [];
    const count = 7 + Math.floor(r() * 4);
    const spanHours = 96; // the last four days
    let at = new Date(NOW.getTime() - spanHours * 60 * 60 * 1000);
    for (let i = 0; i < count; i++) {
      at = new Date(Math.min(NOW.getTime() - (count - i) * 20 * 60 * 1000, at.getTime() + (spanHours / count) * (0.5 + r() * 0.8) * 60 * 60 * 1000));
      if (at.getHours() < 8) at.setHours(8 + Math.floor(r() * 3), Math.floor(r() * 60));
      if (at.getHours() >= 23) at.setHours(21, Math.floor(r() * 60));
      const fromLeader = leaders.length && (i === count - 1 || r() < 0.3);
      const m = fromLeader ? pickFrom(leaders) : pickFrom(roster);
      const text = fromLeader ? (i === count - 1 ? LEADER_LINES[0] : pickFrom(LEADER_LINES.slice(1))) : pickFrom(MEMBER_LINES);
      messages.push({ user: userById.get(m.userId), roleLabel: m.title || ROLE_LABEL[m.role], text, at: new Date(at) });
    }
    return messages.sort((a, b) => a.at - b.at);
  }
  const fmtDay = (d) => d.toLocaleDateString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" });

  // ---------- Notifications, activity and chat spaces (demo) ----------
  const hoursAgo = (h) => new Date(NOW.getTime() - h * 60 * 60 * 1000);
  const WSUSA_NOTICES = [
    { title: "Officer training closes Friday", body: "Officers with pending training must finish it to keep their role this semester." },
    { title: "Club renewal window is open", body: "Presidents: confirm your roster and advisor for Spring 2027 by [WSUSA deadline]." },
  ];

  /** In-app notifications for a person: reminders for their clubs' events this week, club announcements, WSUSA notices. */
  function notificationsFor(userId) {
    const mine = memberClubs(userId).map((m) => m.clubId);
    const items = [];
    for (const clubId of mine) {
      const next = (eventsByClub.get(clubId) || []).find((e) => e.start > NOW && e.start - NOW < 7 * DAY);
      if (next) items.push({ id: `ev-${next.id}`, type: "reminder", clubId, title: `${next.title} · ${clubById.get(clubId).name}`, body: `${fmtDay(next.start)} in ${next.building} ${next.room}.`, at: hoursAgo(2 + (clubId % 20)) });
      const announcement = clubChat(clubId).filter((m) => m.roleLabel !== "Member").pop();
      if (announcement) items.push({ id: `an-${clubId}-${announcement.at.getTime()}`, type: "announcement", clubId, title: `${clubById.get(clubId).name}`, body: announcement.text, at: announcement.at });
    }
    WSUSA_NOTICES.forEach((n, i) => items.push({ id: `wsusa-${i}`, type: "announcement", clubId: null, title: `WSUSA: ${n.title}`, body: n.body, at: hoursAgo(20 + i * 30) }));
    return items.sort((a, b) => b.at - a.at);
  }

  /** Campus activity, aggregated so no individual student is named. */
  function activityFeed() {
    const items = [];
    const recent = events.filter((e) => e.start <= NOW).slice(-14);
    for (const e of recent) {
      const n = (checkInsByEvent.get(e.id) || []).length;
      if (n) items.push({ kind: "check-in", at: new Date(Math.min(NOW, e.start.getTime() + 15 * 60 * 1000)), club: clubById.get(e.clubId), text: `${n} students checked in to ${e.title}`, place: `${e.building} ${e.room}` });
    }
    const upcoming = events.filter((e) => e.start > NOW).slice(0, 12);
    upcoming.slice(0, 5).forEach((e, i) => items.push({ kind: "rsvp", at: hoursAgo(0.3 + i * 0.7), club: clubById.get(e.clubId), text: `${3 + ((e.id.length * 7 + i) % 9)} new RSVPs for ${e.title}`, place: `${e.building} ${e.room}` }));
    upcoming.slice(5, 7).forEach((e, i) => items.push({ kind: "room", at: hoursAgo(1.5 + i * 2), club: clubById.get(e.clubId), text: `${e.title} moved to ${BUILDINGS[(i + 3) % BUILDINGS.length]} ${200 + i * 15}`, place: null }));
    items.push({ kind: "wsusa", at: hoursAgo(5), club: null, text: `WSUSA: ${WSUSA_NOTICES[1].title}`, place: null });
    return items.sort((a, b) => b.at - a.at);
  }

  // Campus-wide Chat spaces for the Spaces Hub (names from the requirements list; demo content).
  const CAMPUS_SPACES = [
    { id: "wsusa-general", name: "WSUSA General Assembly", kind: "Campus leadership", lines: ["Agenda for Thursday's assembly is posted in the shared drive.", "Reminder: club funding requests are due before the next assembly.", "Thanks to everyone who volunteered at the involvement fair!"] },
    { id: "student-senate", name: "Student Senate", kind: "Campus leadership", lines: ["Senate meets Tuesday at noon.", "Please review the draft club policy before the vote.", "Minutes from last week are attached."] },
    { id: "outdoor-leaders", name: "Outdoor Program Leaders", kind: "Campus leadership", lines: ["Trip roster for Saturday is full.", "Gear checkout moves to the morning this week.", "Who can cover the Sunday hike?"] },
    { id: "cs-club", name: "Computer Science Club", kind: "Club", lines: ["Hack night this Friday, bring a laptop!", "Slides from the Git workshop are up.", "Anyone want to form a team for the coding contest?"] },
  ];

  function spaceMessages(spaceId) {
    const space = CAMPUS_SPACES.find((s) => s.id === spaceId);
    if (!space) return [];
    let seed = spaceId.length * 131;
    const r = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    return space.lines.map((text, i) => ({ user: students[Math.floor(r() * students.length)], roleLabel: i === 0 ? "Organizer" : "Member", text, at: hoursAgo((space.lines.length - i) * 9 + r() * 4) }));
  }

  /** Club pairs WSUSA should review as possible duplicates (real club names, so this is real analysis). */
  function possibleDuplicates() {
    const STOP = new Set(["the", "of", "at", "and", "for", "in", "a", "club", "clubs", "society", "association", "student", "students", "chapter", "organization", "wsu", "weber", "state", "university", "group", "national", "american", "us", "honor", "honors", "alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta", "iota", "kappa", "lambda", "mu", "nu", "xi", "omicron", "pi", "rho", "sigma", "tau", "upsilon", "phi", "chi", "psi", "omega"]);
    const acronyms = (n) => [...n.matchAll(/\(([A-Z][A-Za-z&]{1,7})\)/g)].map((m) => m[1].toUpperCase());
    const tokens = (n) => new Set(n.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)));
    const prepared = clubs.map((c) => ({ c, t: tokens(c.name), a: acronyms(c.name) }));
    const pairs = [];
    for (let i = 0; i < prepared.length; i++) {
      for (let j = i + 1; j < prepared.length; j++) {
        const A = prepared[i], B = prepared[j];
        const inter = [...A.t].filter((x) => B.t.has(x)).length;
        const union = new Set([...A.t, ...B.t]).size || 1;
        const same = A.t.size >= 1 && A.t.size === B.t.size && inter === A.t.size;
        const sameAcr = A.a.some((x) => B.a.includes(x)) && inter >= 1;
        if (same || (inter >= 2 && inter / union > 0.5) || sameAcr) pairs.push({ a: A.c, b: B.c, reason: same ? "Same name once filler words are removed" : sameAcr ? "Same acronym" : "Very similar names" });
      }
    }
    return pairs;
  }

  // Sample new-club proposals waiting for WSUSA review (demo), so the review queue isn't empty.
  const SAMPLE_PROPOSALS = [
    { id: "sample-1", name: "Wildcat Climbing Collective", category: "Recreational", type: "Registered", mission: "Weekly bouldering at the Swenson wall, beginner clinics, and weekend climbing trips in Ogden Canyon for students of every skill level.", days: 3 },
    { id: "sample-2", name: "Women in Computing", category: "Academic", type: "Sponsored", mission: "A community for women and non-binary students in computing: mentoring, resume reviews, and trips to regional tech conferences.", days: 5 },
    { id: "sample-3", name: "Board Game Design Guild", category: "Arts & Performance", type: "Affiliate", mission: "Students who design, prototype and playtest their own tabletop games, ending each semester with a public game night.", days: 1 },
  ].map((p, i) => ({
    ...p,
    status: "review",
    submittedAt: hoursAgo(p.days * 24),
    founders: [0, 1, 2].map((k) => {
      const u = students[(i * 37 + k * 11) % students.length];
      return { name: u.name, email: u.email, role: ["President", "Vice President", "Treasurer"][k] };
    }),
    advisor: { name: advisors[i * 7].name, email: advisors[i * 7].email, department: advisors[i * 7].college },
  }));

  window.MockDB = {
    now: NOW,
    sampleProposals: SAMPLE_PROPOSALS,
    possibleDuplicates,
    notificationsFor,
    activityFeed,
    campusSpaces: CAMPUS_SPACES,
    spaceMessages,
    clubChat,
    memberClubs,
    clubOverlap,
    clubDocs,
    currentTerm,
    demoProfiles,
    membershipsFor,
    studentClubSummary,
    eventAttendance,
    attendanceMatrix,
    pendingMembers,
    weeklyCheckIns,
    trainingPending,
    config: CONFIG,
    colleges: COLLEGES,
    users,
    clubs,
    memberships,
    events,
    checkIns,
    reviews,
    getClub: (id) => clubById.get(id),
    getUser: (id) => userById.get(id),
    clubStatus,
    clubStats,
    clubLeaders,
    roleHistory,
    isStudentActive,
    upcomingEvents,
    studentAttendance,
    overview,
  };
})();
