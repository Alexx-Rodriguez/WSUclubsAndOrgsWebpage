// Demo sign-in and permissions. This file is the single source of truth for who can do what.
// The real site will use WSU single sign-on; here you pick one of the demo profiles in data/mock.js.
(function () {
  const db = window.MockDB;

  // Club-level roles, lowest to highest. Each role includes everything the roles before it can do.
  const CLUB_ROLES = ["member", "officer", "vp", "president", "advisor"];
  const CLUB_CAPABILITIES = {
    member: ["Join clubs and subscribe to calendars", "Check in at events", "See your own attendance", "Review clubs after 3 events"],
    officer: ["See club attendance analytics", "Run QR check-in at events", "Create and edit events", "Export attendance (CSV)"],
    vp: ["Approve membership requests", "Edit the club profile", "Assign officer roles"],
    president: ["Hand off the presidency", "Retire the club"],
    advisor: [],
  };
  // Advisors have full permissions over their clubs; VPs have everything except the president's two.
  const PLATFORM_CAPABILITIES = {
    admin: ["See analytics for every club", "Approve new clubs and funding", "Export university-wide reports", "Set officer training requirements"],
    system_admin: ["Change platform-wide settings and rules", "Turn features on and off", "Add administrators"],
  };

  function capabilitiesFor(clubRole) {
    const upTo = CLUB_ROLES.slice(0, CLUB_ROLES.indexOf(clubRole) + 1);
    return upTo.flatMap((r) => CLUB_CAPABILITIES[r]);
  }

  /** Everything a club role can't do yet, so the dashboard can show what's locked. */
  function lockedFor(clubRole) {
    const above = CLUB_ROLES.slice(CLUB_ROLES.indexOf(clubRole) + 1);
    return above.flatMap((r) => CLUB_CAPABILITIES[r]);
  }

  function platformCapabilities(userRole) {
    if (userRole === "system_admin") return [...PLATFORM_CAPABILITIES.admin, ...PLATFORM_CAPABILITIES.system_admin];
    return userRole === "admin" ? PLATFORM_CAPABILITIES.admin : [];
  }

  /** The highest club role a person holds in a club, or null. */
  function clubRole(userId, clubId) {
    const roles = db.membershipsFor(userId).filter((m) => m.clubId === clubId && m.status === "active").map((m) => m.role);
    return roles.sort((a, b) => CLUB_ROLES.indexOf(b) - CLUB_ROLES.indexOf(a))[0] || null;
  }

  /** Can this person manage (see analytics for) this club? Officers and up, plus admins. */
  function canManageClub(user, clubId) {
    if (user.role === "admin" || user.role === "system_admin") return true;
    const role = clubRole(user.id, clubId);
    return role !== null && role !== "member";
  }

  /** Clubs this person leads (officer and up). Admins oversee every club but lead none. */
  function ledClubIds(userId) {
    return db
      .membershipsFor(userId)
      .filter((m) => m.status === "active" && m.role !== "member")
      .map((m) => m.clubId);
  }

  function currentProfile() {
    const fromUrl = new URLSearchParams(location.search).get("as");
    const key = fromUrl || Store.get("profile", null);
    const profile = db.demoProfiles.find((p) => p.key === key);
    if (profile && fromUrl) Store.set("profile", profile.key); // a shared ?as= link keeps you signed in across pages
    return profile ? { ...profile, user: db.getUser(profile.userId) } : null;
  }

  function signIn(key) {
    Store.set("profile", key);
    location.href = `dashboard.html?as=${encodeURIComponent(key)}`;
  }

  function signOut() {
    Store.remove("profile");
    location.href = "index.html";
  }

  window.Auth = { CLUB_ROLES, capabilitiesFor, lockedFor, platformCapabilities, clubRole, canManageClub, ledClubIds, currentProfile, signIn, signOut };
})();
