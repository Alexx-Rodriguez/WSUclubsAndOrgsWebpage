// Google Workspace settings. Leave clientId empty and the site runs in demo mode.
//
// To go live (needs WSU IT; see README):
//  1. Create a Google Cloud project, enable the Google Calendar API and Google Chat API,
//     and configure a Chat app in that project (the Chat API requires one).
//  2. Create an OAuth 2.0 "Web application" client. Add the site's https address as an
//     authorized JavaScript origin. Google sign-in does not work from a file:// page.
//  3. Ask WSU's Google Workspace admins to allow the app (the Chat scopes are sensitive).
//  4. Paste the client ID below, and map clubs to their Chat spaces / calendars.
//
// The client ID is public by design; never put a client secret or a Chat webhook URL here.
window.GOOGLE_CONFIG = {
  clientId: "",
  hostedDomain: "weber.edu", // hint so the Google account picker suggests WSU accounts
  // club id -> Chat space resource name, e.g. { 27: "spaces/AAAA1234" }
  chatSpaces: {},
  // club id -> Google Calendar ID officers publish to, e.g. { 27: "abc123@group.calendar.google.com" }
  clubCalendars: {},
};
