// Crew web: join from an invite link and answer Going / Maybe / Can't go, no app needed.
// A night link (?c=CODE&n=NIGHT) opens on that night: shown before joining, and first after.
// Each browser gets a private anonymous account, so the same person is recognized next week.
(function () {
  "use strict";

  const cfg = window.CREW_CONFIG || {};
  const root = document.getElementById("app");
  const DROP_HOURS = 24;
  const LOOK_AHEAD_DAYS = 21;
  const STATUSES = [["in", "Going"], ["maybe", "Maybe"], ["out", "Can't go"]];

  // ---------- tiny DOM helpers (text is always set with textContent, never HTML) ----------
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }
  const kicker = (text, extra) => el("p", { class: "kicker" + (extra ? " " + extra : "") }, text);
  function render(...nodes) { root.replaceChildren(...nodes.flat(Infinity).filter((n) => n !== null && n !== undefined && n !== false)); }
  function masthead(kick, title, subtitle) {
    return el("div", { class: "masthead" }, kick ? kicker(kick) : null, el("h1", {}, title),
      subtitle ? el("p", { class: "subtitle" }, subtitle) : null);
  }
  function fail(message) {
    render(masthead("Crew", "Something's off."), el("div", { class: "card pad" }, el("p", { class: "muted" }, message)));
  }

  // Small icons (SF Symbols look-alikes), hidden from screen readers.
  const SVG = "http://www.w3.org/2000/svg";
  function icon(name, size) {
    const paths = {
      check: "M3 8.5 6.5 12 13 4.5",
      pin: "M8 14.5s5-4.6 5-8.3A5 5 0 0 0 3 6.2c0 3.7 5 8.3 5 8.3Zm0-6.3a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
      car: "M3.5 9.5 4.8 5.6A1.5 1.5 0 0 1 6.2 4.5h3.6a1.5 1.5 0 0 1 1.4 1.1l1.3 3.9M2.5 9.5h11v3h-11zM4.5 12.5v1.5M11.5 12.5v1.5",
      camera: "M2.5 5.5h2.2l1.2-2h4.2l1.2 2h2.2v7h-11zM8 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    };
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 16 16"); svg.setAttribute("width", size || 16); svg.setAttribute("height", size || 16);
    svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", "icon");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", paths[name]); path.setAttribute("fill", "none"); path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", name === "check" ? "2.4" : "1.5"); path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    return svg;
  }

  // Avatars: initials on a color picked from the name, the same palette and rule as the app.
  const AVATAR_COLORS = ["#7C3AED", "#0E7490", "#B45309", "#BE185D", "#4F46E5", "#15803D", "#C2410C"];
  function initials(name) {
    const letters = String(name || "").trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] || "").join("");
    return letters ? letters.toUpperCase() : "?";
  }
  function avatar(name, large) {
    const sum = [...String(name || "")].reduce((t, ch) => t + ch.codePointAt(0), 0);
    return el("span", { class: "avatar" + (large ? " lg" : ""), style: "background:" + AVATAR_COLORS[sum % AVATAR_COLORS.length], "aria-hidden": "true" }, initials(name));
  }
  function avatarRow(names, limit) {
    const max = limit || 5;
    const shown = names.slice(0, max).map((n) => avatar(n));
    if (names.length > max) shown.push(el("span", { class: "avatar more", "aria-hidden": "true" }, "+" + (names.length - max)));
    return names.length ? el("span", { class: "avatars" }, shown) : null;
  }

  // Home page for crewtraditions.pages.dev with no invite code.
  function home() {
    document.title = "Crew: Friend Traditions";
    const input = el("input", { class: "field", type: "text", placeholder: "ABCD-2345", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Invite code" });
    const error = el("p", { class: "error", hidden: true });
    const go = (event) => {
      event.preventDefault();
      const entered = parseCode(input.value) || parseCode((input.value.match(/[?&]c=([^&#]+)/) || [])[1]);
      if (entered) location.search = "?c=" + entered;
      else { error.textContent = "That doesn't look like an invite code. It has 8 letters and numbers."; error.hidden = false; }
    };
    const feature = (emoji, text) => el("div", { class: "feature" }, el("span", { class: "emoji", "aria-hidden": "true" }, emoji), el("span", {}, text));
    render(
      el("img", { class: "logo", src: "logo.svg", alt: "", width: 56, height: 56 }),
      el("div", { class: "masthead" },
        kicker("Crew · Friend traditions"),
        el("h1", { class: "big" }, "Keep your crew's traditions going."),
        el("p", { class: "subtitle" }, "Taco Tuesdays, Sunday hoops, the monthly dinner. Crew keeps track of who's going, and the night's photos, for the plans your friends never want to miss.")),
      el("div", { class: "card features" },
        feature("✅", "Going, Maybe or Can't go in one tap"),
        feature("📸", "A 24-hour photo drop after every night"),
        feature("📖", "Chapters, a yearly Wrapped and a yearbook"),
        feature("🔗", "Friends without the app can join from a link")),
      el("div", { class: "section" },
        el("a", { class: "btn primary", href: "https://apps.apple.com/app/id6847851746" }, "Get Crew for iPhone")),
      el("form", { class: "section", onsubmit: go },
        el("div", { class: "section-head" }, "Got an invite code?"),
        el("div", { class: "card pad stack" }, input, error, el("button", { class: "btn outline", type: "submit" }, "Open invite"))),
      el("footer", {},
        el("a", { href: "privacy.html" }, "Privacy policy"), " · ",
        el("a", { href: "terms.html" }, "Terms of use"), " · ",
        el("a", { href: "support.html" }, "Support")));
  }

  // ---------- pure helpers (exported for tests) ----------
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function parseCode(input) {
    if (!input) return null;
    const code = String(input).toUpperCase().replace(/[\s-]/g, "");
    return code.length === 8 && [...code].every((ch) => ALPHABET.includes(ch)) ? code : null;
  }
  function tally(rsvps) {
    const counts = { in: 0, maybe: 0, out: 0 };
    for (const r of rsvps) if (counts[r.status] !== undefined) counts[r.status] += 1;
    const parts = [];
    if (counts.in) parts.push(counts.in + " going");
    if (counts.maybe) parts.push(counts.maybe + " maybe");
    return parts.length ? parts.join(" · ") : "No one yet";
  }
  /** "It's on": same rules as the app. Returns null when the tradition has no minimum. */
  function quorum(plan, hangout, going, now) {
    const min = plan.min_in || 0;
    if (min <= 0 || hangout.cancelled) return null;
    if (hangout.decision === "on") return { state: "on", label: "It's on" };
    if (hangout.decision === "off") return { state: "off", label: "Called off" };
    const deadline = new Date(hangout.starts_at).getTime() - (plan.decide_hours || 3) * 3600e3;
    if (!plan.quorum_since || deadline < new Date(plan.quorum_since).getTime()) return null;
    if (now < deadline) {
      return going >= min ? { state: "track", label: "On track", deadline }
        : { state: "needs", label: "Needs " + (min - going) + " more", deadline };
    }
    return going >= min ? { state: "on", label: "It's on" } : { state: "off", label: "Called off" };
  }
  function dropOpen(hangout, now) {
    const start = new Date(hangout.starts_at).getTime();
    return !hangout.cancelled && now >= start && now < start + DROP_HOURS * 3600e3;
  }
  function newId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  // Apple Maps on Apple devices, Google Maps elsewhere; both open the app when it's installed.
  const directions = (place) => /iPhone|iPad|Macintosh/.test(navigator.userAgent)
    ? "https://maps.apple.com/?daddr=" + encodeURIComponent(place) + "&dirflg=d"
    : "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(place);
  const when = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) + " · " +
      d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  };
  // "In 2 days", "Today", "Tomorrow", "Happening now" — like the app's countdown, kept simple.
  function countdown(startIso, minutes, now) {
    const start = new Date(startIso).getTime(), end = start + (minutes || 120) * 60e3;
    if (now >= start && now < end) return "Happening now";
    if (now >= end) return "Ended";
    const day = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const days = Math.round((day(start) - day(now)) / 86400e3);
    if (days === 0) { const h = Math.round((start - now) / 3600e3); return h <= 1 ? "Soon" : "In " + h + " hrs"; }
    if (days === 1) return "Tomorrow";
    return "In " + days + " days";
  }
  window.CrewWeb = { parseCode, tally, dropOpen, quorum };

  // Shrinks a photo to `side` px on its longest side, as JPEG. Same sizes as the app: 1440 px for the
  // photo, 360 px for the small copy that tiles show first.
  async function toJPEG(file, side, quality) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  }

  // ---------- start ----------
  const code = parseCode(new URLSearchParams(location.search).get("c"));
  // The night this link is about, if any (a UUID; anything else is ignored).
  const nightId = (() => {
    const raw = (new URLSearchParams(location.search).get("n") || "").trim().toLowerCase();
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(raw) ? raw : null;
  })();
  if (!cfg.url || !cfg.publishableKey || !window.supabase) {
    fail("This invite page isn't set up yet. Ask whoever sent it to check the Crew setup.");
    return;
  }
  if (!code) {
    // A bare visit (no ?c=) is the home page; a ?c= that doesn't parse is a broken link.
    if (new URLSearchParams(location.search).has("c")) fail("This link is missing part of its invite code. Ask for the link again.");
    else home();
    return;
  }
  const db = window.supabase.createClient(cfg.url, cfg.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "crew-web-session" },
  });

  let state = { crewId: null, crewName: "", memberId: null, people: [], hangouts: [], plans: {}, rsvps: [], photos: [], photoURLs: {}, guests: [], guestMode: false };

  // One sign-in at a time: quick taps while the first account is being made share it.
  let signingIn = null;
  function signIn() {
    if (!signingIn) {
      signingIn = (async () => {
        const { data } = await db.auth.getSession();
        if (data.session) return data.session.user.id;
        const result = await db.auth.signInAnonymously();
        if (result.error) throw result.error;
        return result.data.user.id;
      })();
      signingIn.catch(() => { signingIn = null; });
    }
    return signingIn;
  }

  async function preview() {
    const { data, error } = await db.rpc("crew_preview", { p_code: code });
    if (error) throw error;
    return data;
  }

  // Title, time, place and how many are going for the linked night; null if it's gone (or no night).
  async function nightPreview() {
    if (!nightId) return null;
    const { data, error } = await db.rpc("night_preview", { p_code: code, p_hangout: nightId });
    return error ? null : data;
  }

  async function main() {
    try {
      // No account until someone joins: just looking at an invite doesn't count as a user.
      // A returning visitor's saved session still says who they are.
      const crew = await preview();
      if (!crew) return fail("This invite doesn't match a crew anymore. Ask for a new link.");
      state.crewId = crew.crew_id;
      state.crewName = crew.name;
      if (crew.my_member_id) {
        state.memberId = crew.my_member_id;
        await load();
      } else if (nightId) {
        // A night link from a crew you're not in: answer that night as a guest, and ask to join.
        await showGuest(crew, await nightPreview());
      } else if (isIPhone()) {
        showInvite(crew); // the app first; the web is the backup
      } else {
        showJoin(crew, null);
      }
    } catch (error) {
      fail(error && error.message && /fetch|network/i.test(error.message)
        ? "You seem to be offline. Check your connection and reload."
        : "Couldn't open this invite right now. Try again in a minute.");
      console.error(error);
    }
  }

  // ---------- join ----------
  function showJoin(crew, night) {
    let claim = null;
    const people = crew.members || [];
    const nameInput = el("input", { class: "field", type: "text", placeholder: "Your name", maxlength: "60", autocomplete: "given-name", "aria-label": "Your name" });
    const nameBlock = el("div", {}, el("span", { class: "label" }, "Your name"), nameInput);
    const error = el("p", { class: "error", hidden: true });
    const joinButton = el("button", { class: "btn primary", onclick: join }, "Join crew");
    const list = el("div");

    function pick(id) {
      claim = id;
      drawList();
      nameBlock.hidden = claim !== null;
      update();
    }
    function drawList() {
      const mark = (on) => on ? el("span", { class: "check", "aria-hidden": "true" }, icon("check", 13)) : el("span", { class: "ring", "aria-hidden": "true" });
      list.replaceChildren(
        ...people.map((p) => el("button", {
          class: "row", disabled: p.joined, onclick: () => pick(p.id),
          "aria-pressed": claim === p.id ? "true" : "false",
        }, avatar(p.name, true), el("span", { class: "grow" }, p.name),
          p.joined ? el("span", { class: "status none" }, "Joined") : mark(claim === p.id))),
        el("button", { class: "row", onclick: () => pick(null), "aria-pressed": claim === null ? "true" : "false" },
          el("span", { class: "avatar lg", style: "background:var(--rule);color:var(--ink)", "aria-hidden": "true" }, "+"),
          el("span", { class: "grow" }, "I'm not on the list"), mark(claim === null)),
      );
    }
    function update() { joinButton.disabled = claim === null && !nameInput.value.trim(); }
    nameInput.addEventListener("input", update);

    async function join() {
      joinButton.disabled = true;
      joinButton.textContent = "Joining…";
      error.hidden = true;
      try {
        await signIn();
      } catch (e) {
        error.textContent = /rate|limit|429/i.test((e && e.message) || "")
          ? "Lots of people just joined from this network. Try again in a few minutes."
          : "Couldn't join. Check your connection and try again.";
        error.hidden = false;
        joinButton.textContent = "Join crew";
        update();
        return;
      }
      const { data, error: err } = await db.rpc("join_crew", { p_code: code, p_name: nameInput.value.trim(), p_claim: claim });
      if (err) {
        error.textContent = /already taken/.test(err.message)
          ? "Someone already joined with that name. Pick another, or join as new."
          : "Couldn't join. Check your connection and try again.";
        error.hidden = false;
        joinButton.textContent = "Join crew";
        update();
        if (/already taken/.test(err.message)) { const fresh = await preview(); people.splice(0, people.length, ...(fresh.members || [])); pick(null); }
        return;
      }
      state.memberId = data;
      await load();
    }

    drawList();
    update();
    const nightCard = night ? el("div", { class: "card" },
      el("div", { class: "night-top" },
        el("span", { class: "tile", "aria-hidden": "true" }, night.emoji || "📅"),
        el("div", { class: "night-text" },
          el("p", { class: "night-when" }, night.cancelled ? "Cancelled" : when(night.starts_at)),
          el("p", { class: "night-title" + (night.cancelled ? " cancelled" : "") }, night.title),
          night.place ? el("p", { class: "night-sub" }, night.place) : null)),
      el("div", { class: "night-body" },
        el("p", { class: "tally" + (night.going ? " some" : "") }, night.going === 1 ? "1 going so far" : night.going + " going so far"),
        el("p", { class: "muted small" }, "Say which one is you below, then answer."))) : null;
    render(
      masthead(night ? crew.name + " invited you to" : "You're invited to", night ? night.title : crew.name,
        night ? null : "Crew keeps track of who's going to your group's regular nights. No app needed."),
      nightCard,
      el("div", { class: "section" }, el("div", { class: "section-head" }, "Which one is you?"), el("div", { class: "card list" }, list)),
      el("div", { class: "section stack" }, nameBlock, joinButton, error,
        el("p", { class: "muted small" }, "By joining you agree to the ", el("a", { href: "terms.html" }, "Terms"),
          " and ", el("a", { href: "privacy.html" }, "Privacy policy"), ".")),
      appBlock(false),
    );
  }

  function isIPhone() {
    return /iPhone|iPod/.test(navigator.userAgent) || (/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  }

  function whoIsIn(names) {
    const first = names.slice(0, 2).map((n) => n.split(" ")[0]);
    if (names.length === 1) return first[0] + " is in";
    if (names.length === 2) return first[0] + " and " + first[1] + " are in";
    return first[0] + ", " + first[1] + " and " + (names.length - 2) + " more are in";
  }

  // ---------- invite (iPhone): the app first ----------
  // "Get Crew" copies the invite, then opens the App Store; Crew offers to paste it on first open, and
  // tapping the link again once Crew is installed opens it straight in the app.
  function showInvite(crew) {
    const joined = (crew.members || []).filter((m) => m.joined).map((m) => m.name);
    const note = el("p", { class: "muted small", hidden: true });
    const get = el("button", { class: "btn primary big" }, "Get Crew");
    get.addEventListener("click", async () => {
      get.disabled = true;
      try {
        await copyText(inviteLink(false));
        note.textContent = "Invite copied. When Crew opens, tap Paste to join " + crew.name + ". Or come back and tap your invite link again.";
      } catch (e) {
        note.textContent = "After installing, tap your invite link again, or open Crew and enter the code " + code.slice(0, 4) + "-" + code.slice(4) + ".";
      }
      note.hidden = false;
      setTimeout(() => { location.href = APP_STORE; get.disabled = false; }, 1200);
    });
    const open = el("a", { class: "btn outline", href: "crew://join?c=" + code }, "Already have Crew? Open it");
    const web = el("button", { class: "linkish", onclick: () => showJoin(crew, null) }, "No iPhone? Join on the web");
    render(
      masthead("You're invited to", crew.name, "Crew keeps your group's nights in one place: who's going, the plan, and the photos after."),
      joined.length ? el("div", { class: "who section" }, avatarRow(joined, 6), el("span", { class: "subtitle", style: "margin:0" }, whoIsIn(joined))) : null,
      el("div", { class: "section stack" }, get, open, note),
      el("div", { class: "section center" }, web),
      el("p", { class: "muted small section" }, "By joining you agree to the ", el("a", { href: "terms.html" }, "Terms"),
        " and ", el("a", { href: "privacy.html" }, "Privacy policy"), "."),
      legal(),
    );
  }

  // ---------- a night as a guest ----------
  async function showGuest(crew, night) {
    state.guestMode = true;
    state.crewName = crew.name;
    let mine = null;
    let request = "none";
    const { data: session } = await db.auth.getSession();
    if (session && session.session) {
      const [g, r] = await Promise.all([
        db.rpc("my_guest_answer", { p_code: code, p_hangout: nightId }),
        db.rpc("my_join_request", { p_code: code }),
      ]);
      if (!g.error) mine = g.data;
      if (!r.error && r.data) request = r.data;
      if (request === "member") { // let in since last time
        const fresh = await preview();
        if (fresh && fresh.my_member_id) { state.memberId = fresh.my_member_id; return load(); }
      }
    }
    let status = mine ? mine.status : "";
    const nameInput = el("input", { class: "field", type: "text", placeholder: "Your name", maxlength: "60", autocomplete: "given-name", "aria-label": "Your name" });
    nameInput.value = mine ? mine.name : "";
    const nameBlock = el("div", {}, el("span", { class: "label" }, "Your name"), nameInput);
    const error = el("p", { class: "error", hidden: true });
    const saved = el("p", { class: "muted small" });
    const buttons = el("div", { class: "rsvp", role: "group", "aria-label": "Your answer" });
    const requestBox = el("div", { class: "card pad stack" });
    const over = night ? new Date(night.starts_at).getTime() + night.duration_minutes * 60e3 < Date.now() : true;

    function needName() {
      if (nameInput.value.trim()) { nameBlock.classList.remove("invalid"); return false; }
      nameBlock.classList.add("invalid");
      error.textContent = "Add your name first.";
      error.hidden = false;
      nameInput.focus();
      return true;
    }
    nameInput.addEventListener("input", () => { if (nameInput.value.trim()) { nameBlock.classList.remove("invalid"); error.hidden = true; } });

    function drawButtons() {
      buttons.replaceChildren(...STATUSES.map(([value, label]) => {
        const on = status === value;
        return el("button", { class: (on ? "on " : "") + value, "aria-pressed": on ? "true" : "false", onclick: () => answer(value) },
          on ? icon("check", 13) : null, label);
      }));
      saved.textContent = sending ? "Saving…" : status ? "Saved. You're a guest for this night only."
        : "You'll answer as a guest, just for this night. You won't see the crew's other nights.";
    }
    // Answers go out one after another, so the last tap is the one that sticks.
    let queue = Promise.resolve();
    let sending = 0;
    function answer(value) {
      if (needName()) return;
      error.hidden = true;
      const before = status;
      status = value;
      sending += 1;
      drawButtons();
      queue = queue.then(() => send(value, before)).finally(() => { sending -= 1; drawButtons(); });
    }
    async function send(value, before) {
      try { await signIn(); } catch (e) { status = before; drawButtons(); error.textContent = "Couldn't save. Check your connection and try again."; error.hidden = false; return; }
      const { error: err } = await db.rpc("guest_answer", { p_code: code, p_hangout: nightId, p_name: nameInput.value.trim(), p_status: value });
      if (err) {
        status = before;
        drawButtons();
        error.textContent = /already in this crew/.test(err.message) ? "You're already in this crew. Reload to answer as yourself."
          : /removed/.test(err.message) ? "This link doesn't work for you anymore."
          : /too many guests/.test(err.message) ? "This night has as many guests as it can take."
          : /night not found/.test(err.message) ? "This night is over or no longer on."
          : "Couldn't save. Check your connection and try again.";
        error.hidden = false;
      }
    }
    function drawRequest() {
      const crewName = crew.name;
      const head = el("p", { class: "kicker" }, "Every night with " + crewName);
      if (request === "pending") {
        requestBox.replaceChildren(head, el("p", {}, "Asked. Once you're let in, this page shows the whole crew."));
      } else if (request === "declined") {
        requestBox.replaceChildren(head, el("p", { class: "muted" }, crewName + " didn't add you this time. You can still answer nights you're sent."));
      } else {
        const ask = el("button", { class: "btn outline" }, "Ask to join " + crewName);
        ask.addEventListener("click", async () => {
          if (needName()) return;
          ask.disabled = true;
          try { await signIn(); } catch (e) { ask.disabled = false; return; }
          const { data, error: err } = await db.rpc("request_join", { p_code: code, p_name: nameInput.value.trim() });
          if (err) { ask.disabled = false; error.textContent = /removed/.test(err.message) ? "This link doesn't work for you anymore." : "Couldn't ask. Try again in a minute."; error.hidden = false; return; }
          request = data || "pending";
          if (request === "member") return main();
          drawRequest();
        });
        requestBox.replaceChildren(head, el("p", { class: "muted" }, "Ask to join and the person who made the crew can let you in."), ask);
      }
    }
    drawButtons();
    drawRequest();

    const going = night ? (night.going || 0) + (night.guests_going || 0) : 0;
    const nightCard = night ? el("div", { class: "card" },
      el("div", { class: "night-top" },
        el("span", { class: "tile", "aria-hidden": "true" }, night.emoji || "📅"),
        el("div", { class: "night-text" },
          el("p", { class: "night-when" }, night.cancelled ? "Cancelled" : when(night.starts_at)),
          el("p", { class: "night-title" + (night.cancelled ? " cancelled" : "") }, night.title),
          night.place ? el("p", { class: "night-sub" }, night.place) : null)),
      el("div", { class: "night-body" },
        el("p", { class: "tally" + (going ? " some" : "") }, going === 1 ? "1 going so far" : going + " going so far"))) : null;

    render(
      masthead(crew.name + " invited you to", night ? night.title : crew.name, night ? null : "This night isn't on anymore."),
      nightCard,
      night && !night.cancelled && !over ? el("div", { class: "section stack" }, nameBlock, el("p", { class: "kicker" }, "Are you going?"), buttons, saved) : null,
      el("div", { class: "section stack" }, error, requestBox),
      el("p", { class: "muted small section" }, "By answering you agree to the ", el("a", { href: "terms.html" }, "Terms"),
        " and ", el("a", { href: "privacy.html" }, "Privacy policy"), "."),
      appBlock(false),
      legal(),
    );
  }

  // ---------- the app ----------
  // "Get Crew for iPhone" copies the invite (and, once you've joined, a one-time code that brings
  // you over as the same person), then opens the App Store. After installing, the app's
  // "Paste invite" picks it up. "Open the app" does the same when Crew is already installed.
  const APP_STORE = cfg.appStoreURL || "https://apps.apple.com/app/id6847851746";

  async function inviteLink(joined) {
    let link = location.origin + location.pathname + "?c=" + code;
    // A guest's link keeps the night, so the app opens it as a guest too (not as a crew invite).
    if (!joined && nightId && state.guestMode) link += "&n=" + nightId;
    if (joined && state.crewId) {
      const { data, error } = await db.rpc("create_handoff", { p_crew: state.crewId });
      if (!error && data) link += "&h=" + encodeURIComponent(data);
    }
    return link;
  }

  async function copyText(textPromise) {
    // Safari only allows clipboard writes during the tap; a ClipboardItem holding a promise keeps it.
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": textPromise.then((t) => new Blob([t], { type: "text/plain" })) })]);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(await textPromise);
    }
  }

  function appBlock(joined) {
    const note = el("p", { class: "muted small", hidden: true });
    const get = el("button", { class: "btn primary" }, "Get Crew for iPhone");
    const open = el("button", { class: "btn outline" }, "Already have it? Open Crew");
    get.addEventListener("click", async () => {
      get.disabled = true;
      const link = inviteLink(joined);
      try {
        await copyText(link);
        note.textContent = "Invite copied. After installing, open Crew and tap Paste invite.";
      } catch (e) {
        note.textContent = "After installing, open Crew and enter the code " + code.slice(0, 4) + "-" + code.slice(4) + ".";
      }
      note.hidden = false;
      await link;
      setTimeout(() => { location.href = APP_STORE; }, 900);
    });
    open.addEventListener("click", async () => {
      open.disabled = true;
      const url = new URL(await inviteLink(joined));
      location.href = "crew://join?" + url.searchParams.toString();
      open.disabled = false;
    });
    return el("div", { class: "section" },
      el("div", { class: "section-head" }, "On iPhone?"),
      el("div", { class: "card pad stack" },
        el("p", { class: "muted" }, joined
          ? "Continue in the app as yourself, with reminders, the widget and your crew's chapters. Your answers and photos come with you."
          : state.guestMode
            ? "Answer this night from the app instead, with a reminder before it starts."
            : "Join in the app instead for reminders, the widget and your crew's chapters."),
        get, open, note));
  }

  function legal() {
    return el("footer", {}, el("a", { href: "privacy.html" }, "Privacy"), " · ",
      el("a", { href: "terms.html" }, "Terms"), " · ", el("a", { href: "support.html" }, "Help"));
  }

  // ---------- crew page ----------
  async function load() {
    const now = Date.now();
    const from = new Date(now - DROP_HOURS * 3600e3).toISOString();
    const to = new Date(now + LOOK_AHEAD_DAYS * 86400e3).toISOString();
    const [people, plans, hangouts] = await Promise.all([
      db.from("members").select("id,name,user_id,removed").eq("crew_id", state.crewId).eq("removed", false).order("name"),
      db.from("plans").select("id,title,emoji,place,archived,deleted,min_in,decide_hours,quorum_since").eq("crew_id", state.crewId),
      db.from("hangouts").select("id,plan_id,starts_at,duration_minutes,cancelled,note,deleted,decision")
        .eq("crew_id", state.crewId).eq("deleted", false).gte("starts_at", from).lte("starts_at", to).order("starts_at"),
    ]);
    for (const r of [people, plans, hangouts]) if (r.error) return fail("Couldn't load your crew. Try again in a minute.");
    // A linked night further out than the usual window still opens.
    if (nightId && !hangouts.data.some((h) => h.id === nightId)) {
      const extra = await db.from("hangouts").select("id,plan_id,starts_at,duration_minutes,cancelled,note,deleted,decision")
        .eq("crew_id", state.crewId).eq("id", nightId).eq("deleted", false);
      if (!extra.error && extra.data) hangouts.data.push(...extra.data);
    }
    state.people = people.data;
    state.plans = Object.fromEntries(plans.data.map((p) => [p.id, p]));
    state.hangouts = hangouts.data.filter((h) => {
      const plan = state.plans[h.plan_id];
      return plan && !plan.deleted && !plan.archived;
    });
    const ids = state.hangouts.map((h) => h.id);
    if (ids.length) {
      const [rsvps, photos, guests] = await Promise.all([
        db.from("rsvps").select("hangout_id,member_id,status").in("hangout_id", ids),
        db.from("photos").select("id,hangout_id,member_id,path,created_at").in("hangout_id", ids).eq("deleted", false).order("created_at"),
        db.from("guests").select("hangout_id,name,status").in("hangout_id", ids).eq("removed", false),
      ]);
      state.rsvps = rsvps.data || [];
      state.photos = photos.data || [];
      state.guests = guests.error ? [] : (guests.data || []);
      const paths = state.photos.map((p) => p.path).filter((p) => !state.photoURLs[p]);
      if (paths.length) {
        // The small copy (about 25 KB) where there is one; photos added before it existed use the photo itself.
        const thumbs = await db.storage.from("photos").createSignedUrls(paths.map((p) => p.replace(/\.jpg$/, "_t.jpg")), 3600);
        const missing = [];
        paths.forEach((p, i) => {
          const t = (thumbs.data || [])[i];
          if (t && t.signedUrl) state.photoURLs[p] = t.signedUrl; else missing.push(p);
        });
        if (missing.length) {
          const signed = await db.storage.from("photos").createSignedUrls(missing, 3600);
          for (const s of signed.data || []) if (s.signedUrl) state.photoURLs[s.path] = s.signedUrl;
        }
      }
    } else {
      state.rsvps = [];
      state.photos = [];
      state.guests = [];
    }
    drawCrew();
  }

  function fullNameOf(memberId) {
    const p = state.people.find((x) => x.id === memberId);
    return p ? p.name : "?";
  }

  function nameOf(memberId) {
    const p = state.people.find((x) => x.id === memberId);
    return p ? p.name.split(" ")[0] : "Someone";
  }

  function drawCrew() {
    const me = state.people.find((p) => p.id === state.memberId);
    const now = Date.now();
    const linked = nightId ? state.hangouts.find((h) => h.id === nightId && new Date(h.starts_at).getTime() + h.duration_minutes * 60e3 >= now) : null;
    const upcoming = state.hangouts.filter((h) => new Date(h.starts_at).getTime() + h.duration_minutes * 60e3 >= now && !h.cancelled && h !== linked);
    const drops = state.hangouts.filter((h) => dropOpen(h, now) && new Date(h.starts_at).getTime() + h.duration_minutes * 60e3 < now);

    const sections = [];
    const head = (title, trailing) => el("div", { class: "section-head" }, el("span", {}, title),
      trailing ? el("span", { class: "trail" }, trailing) : null);

    if (linked) sections.push(el("div", { class: "section" }, head(linked.cancelled ? "This night (cancelled)" : "This night"), drawHangout(linked)));
    if (drops.length) sections.push(el("div", { class: "section" }, head("Photo drop open"), drops.map(drawHangout)));
    sections.push(el("div", { class: "section" }, head(linked ? "Also coming up" : "Coming up", upcoming.length ? String(upcoming.length) : null),
      upcoming.length ? upcoming.map(drawHangout) : el("div", { class: "card pad" }, el("p", { class: "muted" }, "Nothing on the calendar yet."))));

    const people = state.people.map((p) => p.name);
    render(
      el("div", { class: "masthead" },
        kicker(me ? "Hi " + me.name.split(" ")[0] : "Crew"),
        el("h1", {}, state.crewName),
        el("div", { class: "who", style: "margin-top:8px" }, avatarRow(people, 6),
          el("span", { class: "subtitle", style: "margin:0" }, people.length === 1 ? "1 person" : people.length + " people"))),
      sections,
      appBlock(true),
      el("p", { class: "muted small section" }, "Bookmark this page to answer next time."),
      legal(),
    );
  }

  function drawHangout(h) {
    const plan = state.plans[h.plan_id];
    const answers = state.rsvps.filter((r) => r.hangout_id === h.id);
    const mine = answers.find((r) => r.member_id === state.memberId);
    const guestsGoing = (state.guests || []).filter((g) => g.hangout_id === h.id && g.status === "in").map((g) => g.name.split(" ")[0] + " (guest)");
    const going = answers.filter((r) => r.status === "in").map((r) => nameOf(r.member_id)).sort((a, b) => a.localeCompare(b)).concat(guestsGoing);
    const goingFull = answers.filter((r) => r.status === "in").map((r) => fullNameOf(r.member_id));
    const now = Date.now();
    const started = new Date(h.starts_at).getTime() <= now;
    const photos = state.photos.filter((p) => p.hangout_id === h.id);
    const membersGoing = going.length - guestsGoing.length; // "It's on" counts the crew, not guests
    const q = started ? null : quorum(plan, h, membersGoing, now);
    const clock = (t) => new Date(t).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
    const quorumLine = q ? el("p", {}, el("span", { class: "quorum" + (q.state === "off" ? " off" : "") },
      q.label + " · " + membersGoing + " of " + plan.min_in + " going" + (q.deadline ? " · decides " + clock(q.deadline) : ""))) : null;
    const anyway = q && q.state === "off" && h.decision === "off"
      ? el("button", { class: "btn outline", onclick: () => itsOnAnyway(h) }, "It's on anyway") : null;

    const rsvp = started ? null : el("div", { class: "rsvp", role: "group", "aria-label": "Your answer" },
      STATUSES.map(([value, label]) => {
        const on = mine && mine.status === value;
        return el("button", {
          class: (on ? "on " : "") + value, "aria-pressed": on ? "true" : "false",
          onclick: () => answer(h, on ? "" : value),
        }, on ? icon("check", 13) : null, label);
      }));

    let upload = null;
    if (dropOpen(h, now)) {
      const input = el("input", { type: "file", accept: "image/*", multiple: true, onchange: (e) => addPhotos(h, e.target.files) });
      upload = el("label", { class: "upload btn outline" }, input, icon("camera"), "Add your photos");
    }

    const guestCount = guestsGoing.length ? guestsGoing.length + (guestsGoing.length === 1 ? " guest" : " guests") : "";
    const memberCounts = tally(answers);
    const counts = !guestCount ? memberCounts : memberCounts === "No one yet" ? guestCount + " going" : memberCounts + " · " + guestCount;
    return el("div", { class: "card" },
      el("div", { class: "night-top" },
        el("span", { class: "tile", "aria-hidden": "true" }, plan.emoji || "📅"),
        el("div", { class: "night-text" },
          el("p", { class: "night-when" }, h.cancelled ? "Cancelled" : countdown(h.starts_at, h.duration_minutes, now)),
          el("h2", { class: "night-title" + (h.cancelled ? " cancelled" : "") }, plan.title),
          el("p", { class: "night-sub" }, when(h.starts_at)))),
      el("div", { class: "night-body" },
        plan.place ? el("div", { class: "place" }, icon("pin", 18), el("span", { class: "grow" }, plan.place),
          el("a", { class: "pill-link", href: directions(plan.place), target: "_blank", rel: "noopener" }, icon("car", 14), "Directions")) : null,
        h.note ? el("p", { class: "note" }, h.note) : null,
        quorumLine,
        anyway,
        rsvp,
        el("div", {},
          el("div", { class: "who" }, avatarRow(goingFull), el("span", { class: "tally" + (going.length ? " some" : "") }, counts)),
          going.length ? el("p", { class: "names" }, going.join(", ")) : null),
        photos.length ? el("div", { class: "photos" }, photos.map((p) => state.photoURLs[p.path]
          ? el("img", { src: state.photoURLs[p.path], alt: "Photo from " + nameOf(p.member_id), loading: "lazy" }) : null)) : null,
        upload));
  }

  async function itsOnAnyway(h) {
    const { error } = await db.rpc("set_its_on", { p_hangout: h.id });
    if (error) return alertInline("Couldn't turn it back on. Check your connection and try again.");
    h.decision = "on";
    drawCrew();
  }

  async function answer(h, status) {
    const row = { hangout_id: h.id, member_id: state.memberId, crew_id: state.crewId, status, updated_at: new Date().toISOString() };
    const previous = state.rsvps.slice();
    state.rsvps = state.rsvps.filter((r) => !(r.hangout_id === h.id && r.member_id === state.memberId)).concat([row]);
    drawCrew(); // show it right away
    const { error } = await db.from("rsvps").upsert(row, { onConflict: "hangout_id,member_id" });
    if (error) {
      state.rsvps = previous;
      drawCrew();
      alertInline("Couldn't save your answer. Check your connection and try again.");
    }
  }

  async function addPhotos(h, files) {
    for (const file of [...files].slice(0, 20)) {
      try {
        const id = newId();
        const path = `${state.crewId}/${id}.jpg`;
        const jpeg = await toJPEG(file, 1440, 0.72);
        const up = await db.storage.from("photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
        if (up.error) throw up.error;
        const thumb = await toJPEG(file, 360, 0.7); // best effort: tiles fall back to the photo itself
        if (thumb) await db.storage.from("photos").upload(path.replace(/\.jpg$/, "_t.jpg"), thumb, { contentType: "image/jpeg", upsert: true });
        const now = new Date().toISOString();
        const ins = await db.from("photos").insert({ id, crew_id: state.crewId, hangout_id: h.id, member_id: state.memberId,
          path, deleted: false, created_at: now, updated_at: now });
        if (ins.error) throw ins.error;
      } catch (error) {
        console.error(error);
        alertInline("A photo didn't upload. Try again.");
      }
    }
    await load();
  }

  function alertInline(message) {
    const note = el("p", { class: "toast error", role: "alert" }, message);
    root.prepend(note);
    setTimeout(() => note.remove(), 5000);
  }

  // Refresh when the page comes back to the front, so answers stay current.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.memberId) load().catch(console.error);
  });

  main();
})();
