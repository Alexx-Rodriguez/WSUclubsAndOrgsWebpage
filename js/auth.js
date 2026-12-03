// Demo sign-in and permissions. This file is the single source of truth for who can do what.
// The real site will use WSU single sign-on; here you pick one of the demo profiles in data/mock.js.
(function () {
  const db = window.MockDB;

  // Student roles inside a club, lowest to highest. Each role includes everything before it.
  // Running a club (the Officer Hub) belongs to student leaders: officer and up.
  const CLUB_ROLES = ["member", "officer", "vp", "president"];
  const CLUB_CAPABILITIES = {
    member: ["Join clubs and subscribe to calendars", "Check in at events", "See your own attendance", "Review clubs after 3 events"],
    officer: ["Use the Officer Hub for your club", "Run QR check-in at events", "Create events and post announcements", "Export attendance (CSV and PDF)"],
    vp: ["Approve membership requests", "Edit the club profile", "Assign officer roles"],
    president: ["Submit WSUSA officer forms", "Hand off the presidency", "Retire the club"],
  };

  // Oversight roles: they watch over clubs but don't run them, so no Officer Hub.
  const OVERSIGHT_CAPABILITIES = {
    advisor: [
      "Faculty oversight of chartered student organizations",
      "View comprehensive attendance and retention reports",
      "Assign new student presidents if a club is vacant",
      "Verify club alignment with university policies",
      "Download semester activity data for accreditation",
    ],
    admin: [
      "University-wide clubs & organizations administration",
      "Review and charter new club applications",
      "Manage officer forms and accept or reject submissions",
      "Allocate WSUSA student activity grant funding",
      "Monitor inactive organizations and pilot periods",
    ],
    // Platform settings stay with system administrators (decided earlier; WSUSA admins can't change them).
    system_admin: ["Manage platform-wide configurations and rules", "Turn features on and off", "Add administrators"],
  };
  const NO_HUB = "Use the Officer Hub (student leaders only)";

  function capabilitiesFor(clubRole) {
    return CLUB_ROLES.slice(0, CLUB_ROLES.indexOf(clubRole) + 1).flatMap((r) => CLUB_CAPABILITIES[r]);
  }

  /** What a student's role can't do yet, so the dashboard can show what's locked. */
  function lockedFor(clubRole) {
    return CLUB_ROLES.slice(CLUB_ROLES.indexOf(clubRole) + 1).flatMap((r) => CLUB_CAPABILITIES[r]);
  }

  /** Capabilities and locks for advisors and admins. */
  function oversightPermissions(userRole) {
    if (userRole === "advisor") return { can: OVERSIGHT_CAPABILITIES.advisor, locked: [NO_HUB, "Download data for clubs you don't advise"] };
    if (userRole === "admin") return { can: OVERSIGHT_CAPABILITIES.admin, locked: [NO_HUB, ...OVERSIGHT_CAPABILITIES.system_admin] };
    if (userRole === "system_admin") return { can: [...OVERSIGHT_CAPABILITIES.admin, ...OVERSIGHT_CAPABILITIES.system_admin], locked: [NO_HUB] };
    return null;
  }

  /** A student's highest role in a club, or null. Advisor links are not club roles. */
  function clubRole(userId, clubId) {
    const roles = db
      .membershipsFor(userId)
      .filter((m) => m.clubId === clubId && m.status === "active" && CLUB_ROLES.includes(m.role))
      .map((m) => m.role);
    return roles.sort((a, b) => CLUB_ROLES.indexOf(b) - CLUB_ROLES.indexOf(a))[0] || null;
  }

  /** Clubs this person leads as a student (officer and up): the clubs they can open in the Officer Hub. */
  function ledClubIds(userId) {
    return db
      .membershipsFor(userId)
      .filter((m) => m.status === "active" && ["officer", "vp", "president"].includes(m.role))
      .map((m) => m.clubId);
  }

  function canUseOfficerHub(user, clubId) {
    return ledClubIds(user.id).includes(clubId);
  }

  /** Advisors and admins can read a view-only report for any club. */
  function canViewClubReports(user) {
    return ["advisor", "admin", "system_admin"].includes(user.role);
  }

  function advisedClubIds(userId) {
    return db
      .membershipsFor(userId)
      .filter((m) => m.status === "active" && m.role === "advisor")
      .map((m) => m.clubId);
  }

  /** Advisors can assign a new president for the clubs they advise. */
  function canAssignPresident(user, clubId) {
    return user.role === "advisor" && advisedClubIds(user.id).includes(clubId);
  }

  /** Admins can download any club's attendance; advisors only for the clubs they advise. */
  function canExportClub(user, clubId) {
    return user.role === "admin" || user.role === "system_admin" || advisedClubIds(user.id).includes(clubId);
  }

  function currentProfile() {
    const fromUrl = new URLSearchParams(location.search).get("as");
    const key = fromUrl || Store.get("profile", null);
    const profile = db.demoProfiles.find((p) => p.key === key);
    // A shared ?as= link keeps you signed in across pages; demo previews (&sim=1) don't switch who's signed in.
    if (profile && fromUrl && !new URLSearchParams(location.search).has("sim")) Store.set("profile", profile.key);
    if (profile?.key === "demo" && !Store.get("demoMode", false)) Store.set("demoMode", true);
    return profile ? { ...profile, user: db.getUser(profile.userId) } : null;
  }

  function signIn(key, returnTo) {
    Store.set("profile", key);
    if (key === "demo") Store.set("demoMode", true); // the presenter profile always has the demo tools
    location.href = returnTo || `dashboard.html?as=${encodeURIComponent(key)}`;
  }

  function signOut() {
    Store.remove("profile");
    location.href = "index.html";
  }

  window.Auth = {
    CLUB_ROLES,
    capabilitiesFor,
    lockedFor,
    oversightPermissions,
    clubRole,
    ledClubIds,
    advisedClubIds,
    canUseOfficerHub,
    canViewClubReports,
    canAssignPresident,
    canExportClub,
    currentProfile,
    signIn,
    signOut,
  };
})();
