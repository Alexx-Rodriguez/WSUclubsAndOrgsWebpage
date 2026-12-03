// Google Workspace: sign-in (Google Identity Services token model), Calendar v3 and Chat v1.
// Live only when js/google-config.js has a client ID and the page is served over http(s);
// otherwise every caller falls back to its demo behaviour. Access tokens stay in memory only.
(function () {
  const cfg = window.GOOGLE_CONFIG || {};
  const AUTH = "https://www.googleapis.com/auth/";
  const SCOPES = {
    calendar: AUTH + "calendar.events",
    chatRead: AUTH + "chat.messages.readonly",
    chatSend: AUTH + "chat.messages.create",
    spacesRead: AUTH + "chat.spaces.readonly",
    spacesCreate: AUTH + "chat.spaces.create",
  };
  // Plain-language descriptions shown in confirmation dialogs before Google asks for consent.
  const SCOPE_TEXT = {
    [SCOPES.calendar]: "View and edit events on your Google calendars",
    [SCOPES.chatRead]: "Read messages in Google Chat spaces you belong to",
    [SCOPES.chatSend]: "Send Google Chat messages as you",
    [SCOPES.spacesRead]: "See which Google Chat spaces you belong to",
    [SCOPES.spacesCreate]: "Start a direct message in Google Chat",
  };

  function isLive() {
    return Boolean(cfg.clientId) && /^https?:$/.test(location.protocol);
  }

  let gisLoading = null;
  function loadGis() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    gisLoading ||= new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Couldn't load Google sign-in. Check your connection."));
      document.head.append(s);
    });
    return gisLoading;
  }

  const tokenCache = new Map(); // scope list -> { token, expires }
  async function getToken(scopes) {
    const key = [...scopes].sort().join(" ");
    const hit = tokenCache.get(key);
    if (hit && hit.expires > Date.now() + 60_000) return hit.token;
    await loadGis();
    const token = await new Promise((resolve, reject) => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: cfg.clientId,
        scope: key,
        hd: cfg.hostedDomain,
        callback: (r) => (r.error ? reject(new Error(r.error_description || r.error)) : resolve(r)),
        error_callback: (e) => reject(new Error(e.message || "Google sign-in was closed.")),
      });
      client.requestAccessToken({ prompt: "" });
    });
    tokenCache.set(key, { token: token.access_token, expires: Date.now() + token.expires_in * 1000 });
    return token.access_token;
  }

  async function api(method, url, scopes, body) {
    if (!isLive()) throw new Error("Google isn't connected (demo mode).");
    const token = await getToken(scopes);
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || `Google returned ${res.status}`);
    return data;
  }

  // ---------- Calendar v3 ----------
  const TZ = "America/Denver";
  const localStamp = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;

  /** Adds an event with a 30-minute popup reminder. calendarId "primary" = the signed-in user's calendar. */
  function insertEvent({ title, start, end, location, description, recurrence }, calendarId = "primary") {
    return api("POST", `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, [SCOPES.calendar], {
      summary: title,
      location,
      description,
      start: { dateTime: localStamp(start), timeZone: TZ },
      end: { dateTime: localStamp(end), timeZone: TZ },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 30 }] },
      ...(recurrence ? { recurrence } : {}),
    });
  }

  /** Upcoming events on a calendar (e.g. a club's), soonest first. Read live; never stored. */
  async function listEvents(calendarId, max = 10) {
    const params = new URLSearchParams({ timeMin: new Date().toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: String(max) });
    const data = await api("GET", `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`, [SCOPES.calendar]);
    return (data?.items || []).map((e) => ({ title: e.summary || "(untitled)", start: new Date(e.start?.dateTime || e.start?.date), location: e.location || "", link: e.htmlLink }));
  }

  // ---------- Chat v1 ----------
  const CHAT = "https://chat.googleapis.com/v1/";

  async function listSpaces() {
    const data = await api("GET", `${CHAT}spaces?pageSize=100`, [SCOPES.spacesRead]);
    return (data?.spaces || []).filter((s) => s.spaceType !== "DIRECT_MESSAGE");
  }

  /** Newest 25 messages, returned oldest first. Fetched live each time; never stored. */
  async function listMessages(space) {
    const data = await api("GET", `${CHAT}${space}/messages?pageSize=25&orderBy=createTime%20desc`, [SCOPES.chatRead]);
    return (data?.messages || []).reverse();
  }

  function createMessage(space, text) {
    return api("POST", `${CHAT}${space}/messages`, [SCOPES.chatSend], { text });
  }

  /** Finds or starts a 1:1 Chat with a WSU email, then sends the message. Returns the space. */
  async function sendDirectMessage(email, text) {
    const scopes = [SCOPES.spacesRead, SCOPES.spacesCreate, SCOPES.chatSend];
    let space;
    try {
      space = await api("GET", `${CHAT}spaces:findDirectMessage?name=${encodeURIComponent(`users/${email}`)}`, scopes);
    } catch {
      space = await api("POST", `${CHAT}spaces:setup`, scopes, {
        space: { spaceType: "DIRECT_MESSAGE" },
        memberships: [{ member: { name: `users/${email}`, type: "HUMAN" } }],
      });
    }
    await createMessage(space.name, text);
    return space;
  }

  /** Link that opens a space in Google Chat. */
  function spaceUrl(space) {
    if (space?.spaceUri) return space.spaceUri;
    if (space?.name) return `https://chat.google.com/room/${space.name.replace("spaces/", "")}`;
    return "https://chat.google.com/";
  }

  // ---------- Connection status (account card) ----------
  const SERVICE_SCOPES = { calendar: [SCOPES.calendar], chat: [SCOPES.chatRead, SCOPES.chatSend, SCOPES.spacesRead] };
  const DEMO_FLAGS = { calendar: "googleCalendarConnected", chat: "googleConnected" };

  /** Connected = a valid token for that service (live), or the demo flag. */
  function isConnected(service) {
    if (!isLive()) return Store.get(DEMO_FLAGS[service], false);
    const key = [...SERVICE_SCOPES[service]].sort().join(" ");
    return (tokenCache.get(key)?.expires ?? 0) > Date.now();
  }

  /** Sign in for a service: Google's consent screen when live, a demo flag otherwise. */
  async function connect(service) {
    if (!isLive()) return Store.set(DEMO_FLAGS[service], true);
    await getToken(SERVICE_SCOPES[service]);
  }

  function disconnect(service) {
    if (!isLive()) return Store.remove(DEMO_FLAGS[service]);
    tokenCache.delete([...SERVICE_SCOPES[service]].sort().join(" "));
  }

  window.Google = { isLive, isConnected, connect, disconnect, SCOPES, SCOPE_TEXT, insertEvent, listEvents, listSpaces, listMessages, createMessage, sendDirectMessage, spaceUrl, config: cfg };
})();
