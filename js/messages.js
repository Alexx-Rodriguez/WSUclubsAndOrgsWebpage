// Spaces Hub: Google Chat spaces for clubs and campus leadership, with a composer that confirms
// before sending. Live (your real Chat spaces) when Google is configured; demo spaces otherwise.
const db = window.MockDB;
const { $, el, fmt, badge, button, definitionList } = UI;

const profile = Auth.currentProfile();
const main = $("#main");

function band(title, lede) {
  const b = el("section", "hero page-band");
  const inner = el("div", "container hero-inner");
  inner.append(el("p", "eyebrow", "WSUSA · Messages"), el("h1", "page-title", title), el("p", "hero-lede", lede));
  b.append(inner);
  return b;
}

/** Spaces this person can open. Demo: campus spaces + one per club they belong to. */
function demoSpaces() {
  const campus = db.campusSpaces.map((s) => ({ key: s.id, name: s.name, group: s.kind === "Club" ? "Clubs" : "Campus leadership", messages: () => db.spaceMessages(s.id) }));
  const clubs = db.memberClubs(profile.user.id).map((m) => ({ key: `club-${m.clubId}`, name: m.club.name, group: "Your clubs", clubId: m.clubId, messages: () => db.clubChat(m.clubId) }));
  return [...campus, ...clubs];
}

function messageItem(m, mine) {
  const li = el("li", mine ? "chat-msg chat-msg-mine" : "chat-msg");
  const head = el("div", "chat-msg-head");
  head.append(el("span", "chat-msg-name", mine ? "You" : m.user.name));
  if (!mine && m.roleLabel && m.roleLabel !== "Member") head.append(el("span", "chat-msg-role", m.roleLabel));
  head.append(el("span", "chat-msg-time", fmt.when.format(m.at)));
  li.append(head, el("p", "chat-msg-text", m.text));
  return li;
}

function render(spaces, live) {
  const wrap = el("section", "container section");
  const split = el("div", "split spaces-hub");

  // Space list: buttons on desktop, a dropdown on phones
  const side = el("aside", "sidebar");
  side.setAttribute("aria-label", "Spaces");
  const phonePick = el("select", "input");
  phonePick.id = "space-select";
  const phoneLabel = el("label", "field phone-only");
  phoneLabel.htmlFor = "space-select";
  phoneLabel.append(el("span", "field-label", "Space"), phonePick);
  const lists = el("div", "desktop-only space-groups");
  side.append(phoneLabel, lists);

  const pane = el("section", "results space-pane");
  pane.setAttribute("aria-label", "Conversation");
  split.append(side, pane);
  wrap.append(split);

  let current = spaces[0];
  function drawList() {
    const groups = [...new Set(spaces.map((s) => s.group))];
    lists.replaceChildren(
      ...groups.map((g) => {
        const fs = el("fieldset", "filter-list");
        fs.append(el("legend", "field-label", g));
        const inner = el("div");
        for (const s of spaces.filter((x) => x.group === g)) {
          const b = el("button", "filter", s.name);
          b.type = "button";
          b.setAttribute("aria-pressed", String(s === current));
          b.addEventListener("click", () => select(s));
          inner.append(b);
        }
        fs.append(inner);
        return fs;
      }),
    );
    phonePick.replaceChildren(
      ...spaces.map((s, i) => {
        const o = el("option", "", `${s.name} (${s.group})`);
        o.value = i;
        o.selected = s === current;
        return o;
      }),
    );
  }
  phonePick.addEventListener("change", () => select(spaces[Number(phonePick.value)]));

  async function select(space) {
    current = space;
    drawList();
    const head = el("div", "results-head");
    head.append(el("p", "results-count", space.name));
    const open = el("a", "side-link", "Open in Google Chat");
    open.href = live ? Google.spaceUrl(space.raw) : "https://chat.google.com/";
    open.target = "_blank";
    open.rel = "noopener";
    open.setAttribute("aria-label", `Open ${space.name} in Google Chat (opens in a new tab)`);
    head.append(open);
    const log = el("ul", "chat-log space-log");
    log.setAttribute("role", "log");
    log.setAttribute("aria-label", `${space.name}, recent messages`);
    log.append(el("li", "muted-text", "Loading recent messages…"));
    pane.replaceChildren(head, log, composer(space, log));
    let msgs;
    try {
      msgs = live
        ? (await Google.listMessages(space.key)).map((m) => ({ user: { name: m.sender?.displayName || "Member" }, text: m.text || "(attachment)", at: new Date(m.createTime) }))
        : await new Promise((r) => setTimeout(() => r(space.messages()), 300)); // stands in for the live fetch
    } catch (err) {
      log.replaceChildren(el("li", "form-error", `Couldn't load messages: ${err.message}`));
      return;
    }
    log.replaceChildren(...(msgs.length ? msgs.map((m) => messageItem(m, false)) : [el("li", "muted-text", "No messages yet.")]));
    log.scrollTop = log.scrollHeight;
  }

  function composer(space, log) {
    const form = el("form", "hub-form space-composer");
    form.noValidate = true;
    const text = el("textarea", "input textarea");
    text.id = "space-message";
    text.rows = 3;
    text.maxLength = 1000;
    text.placeholder = `Message ${space.name}…`;
    const label = el("label", "field");
    label.htmlFor = "space-message";
    label.append(el("span", "field-label", "New message"), text);
    const status = el("div", "assign-result");
    status.setAttribute("role", "status");
    const review = button("Review & send", "btn-primary align-start");
    review.type = "submit";
    form.append(label, review, status);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const msg = text.value.trim();
      if (!msg) return status.replaceChildren(el("p", "form-error", "Write a message first."));
      // Confirmation: what, where, from whom, and what Google access it uses
      const box = el("div", "confirm-box");
      box.append(
        definitionList([
          ["Space", space.name],
          ["From", `${profile.user.name} <${profile.user.email}>`],
          ["Message", msg],
          ["Access requested", Google.SCOPE_TEXT[Google.SCOPES.chatSend]],
        ]),
      );
      const row = el("div", "dlg-actions");
      const send = button("Send", "btn-primary", async () => {
        send.disabled = edit.disabled = true;
        if (live) {
          try {
            await Google.createMessage(space.key, msg);
          } catch (err) {
            box.append(el("p", "form-error", `Not sent: ${err.message}`));
            send.disabled = edit.disabled = false;
            return;
          }
        }
        log.append(messageItem({ text: msg, at: new Date() }, true));
        log.scrollTop = log.scrollHeight;
        text.value = "";
        status.replaceChildren(badge("ok", live ? "Sent to Google Chat." : "Sent (demo: nothing left this page)."));
      });
      const edit = button("Edit", "btn-neutral", () => status.replaceChildren());
      row.append(send, edit);
      box.append(row);
      status.replaceChildren(box);
    });
    return form;
  }

  drawList();
  select(current);
  return wrap;
}

UI.renderChrome("messages");
if (!profile) {
  main.append(band("Sign in to see your spaces", "Messages shows the Google Chat spaces for your clubs and campus leadership."));
  main.querySelector(".hero-inner").append(button("Choose a demo profile", "btn-primary btn-lg align-start", UI.openSignIn));
} else {
  const live = Google.isLive();
  main.append(
    band("Messages", live ? "Your Google Chat spaces, loaded live from your WSU account. Messages aren't stored here." : "Google Chat spaces for your clubs and campus leadership. Demo: spaces and messages are made up, and nothing is sent."),
  );
  if (live) {
    const holder = el("div", "container section");
    const connect = button("Load my Google Chat spaces", "btn-primary", async () => {
      connect.disabled = true;
      try {
        const spaces = (await Google.listSpaces()).map((s) => ({ key: s.name, name: s.displayName || "Untitled space", group: s.spaceType === "SPACE" ? "Spaces" : "Group chats", raw: s }));
        holder.replaceWith(spaces.length ? render(spaces, true) : Object.assign(el("p", "container muted-text"), { textContent: "You aren't in any Google Chat spaces yet." }));
      } catch (err) {
        holder.append(el("p", "form-error", `Couldn't load spaces: ${err.message}`));
        connect.disabled = false;
      }
    });
    holder.append(connect);
    main.append(holder);
  } else {
    main.append(render(demoSpaces(), false));
  }
}
