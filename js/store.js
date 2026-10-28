// Demo-only storage for things a viewer changes (signed-in profile, display settings, share toggle,
// linked Drive files, sent announcements, a draft club application). Lives in this browser only.
// Every access is wrapped: private windows and blocked storage must never break a page.
(function () {
  const PREFIX = "wsuClubsDemo:";

  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage unavailable: the change lasts until the page reloads */
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* nothing stored */
    }
  }

  window.Store = { get, set, remove };
})();
