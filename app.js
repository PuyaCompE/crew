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
  function fail(message) {
    render(kicker("Crew"), el("h1", {}, "Something's off."), el("p", { class: "muted" }, message));
  }

  // Home page for crewtraditions.pages.dev with no invite code.
  function home() {
    document.title = "Crew: Friend Traditions";
    const input = el("input", { type: "text", placeholder: "ABCD-2345", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Invite code" });
    const error = el("p", { class: "error", hidden: true });
    const go = (event) => {
      event.preventDefault();
      const entered = parseCode(input.value) || parseCode((input.value.match(/[?&]c=([^&#]+)/) || [])[1]);
      if (entered) location.search = "?c=" + entered;
      else { error.textContent = "That doesn't look like an invite code. It has 8 letters and numbers."; error.hidden = false; }
    };
    render(
      el("img", { src: "logo.svg", alt: "", width: 56, height: 56, style: "display:block;margin-bottom:18px" }),
      kicker("Crew · Friend traditions"),
      el("h1", {}, "Keep your crew's traditions going."),
      el("div", { class: "bar" }),
      el("p", { class: "note" }, "Taco Tuesdays, Sunday hoops, the monthly dinner. Crew keeps track of who's in, and the night's photos, for the plans your friends never want to miss."),
      el("ul", { class: "meta", style: "padding-left:18px" },
        el("li", {}, "Going, Maybe or Can't go in one tap"),
        el("li", {}, "A 24-hour photo drop after every night"),
        el("li", {}, "Chapters, a yearly Wrapped and a yearbook"),
        el("li", {}, "Friends without the app can join from a link")),
      el("div", { class: "section" },
        el("a", { class: "ink-btn", href: "https://apps.apple.com/app/id6847851746", style: "display:flex;align-items:center;justify-content:center;text-decoration:none;font:700 13px var(--mono);letter-spacing:.08em;text-transform:uppercase" }, "Get Crew for iPhone")),
      el("form", { class: "section stack", onsubmit: go },
        el("div", { class: "section-head" }, el("span", { class: "n" }, "01"), kicker("Got an invite code?", "ink")),
        input, error,
        el("button", { class: "outline-btn", type: "submit" }, "Open invite")),
      el("footer", { class: "meta" },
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
    if (counts.in) parts.push(counts.in + " in");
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
  const when = (iso) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  window.CrewWeb = { parseCode, tally, dropOpen, quorum };

  // Shrinks a photo to 1600 px on its longest side, as JPEG (same as the app).
  async function toJPEG(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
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

  let state = { crewId: null, crewName: "", memberId: null, people: [], hangouts: [], plans: {}, rsvps: [], photos: [], photoURLs: {} };

  async function signIn() {
    const { data } = await db.auth.getSession();
    if (data.session) return data.session.user.id;
    const result = await db.auth.signInAnonymously();
    if (result.error) throw result.error;
    return result.data.user.id;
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
      } else {
        showJoin(crew, await nightPreview());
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
    const nameInput = el("input", { type: "text", placeholder: "Your name", maxlength: "60", autocomplete: "given-name", "aria-label": "Your name" });
    const nameBlock = el("div", { class: "stack" }, kicker("Your name"), nameInput);
    const error = el("p", { class: "error", hidden: true });
    const joinButton = el("button", { class: "ink-btn", onclick: join }, "Join crew");
    const list = el("div");

    function pick(id) {
      claim = id;
      drawList();
      nameBlock.hidden = claim !== null;
      update();
    }
    function drawList() {
      list.replaceChildren(
        ...people.map((p) => el("button", {
          class: "row" + (p.joined ? " disabled" : ""), disabled: p.joined, onclick: () => pick(p.id),
          "aria-pressed": claim === p.id ? "true" : "false",
        }, el("span", { class: "grow" }, p.name), p.joined ? kicker("Joined") : (claim === p.id ? el("span", { class: "check" }, "✓") : null))),
        el("button", { class: "row", onclick: () => pick(null), "aria-pressed": claim === null ? "true" : "false" },
          el("span", { class: "grow" }, "I'm not on the list"), claim === null ? el("span", { class: "check" }, "✓") : null),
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
    const nightCard = night ? el("div", { class: "hangout" },
      el("p", { class: "kicker accent" }, night.cancelled ? "Cancelled" : when(night.starts_at)),
      el("h2", {}, (night.emoji ? night.emoji + " " : "") + night.title),
      night.place ? el("p", { class: "meta" }, night.place) : null,
      el("p", { class: "who" }, night.going === 1 ? "1 going so far" : night.going + " going so far"),
      el("p", { class: "muted" }, "Say which one is you below, then answer.")) : null;
    render(
      kicker(night ? crew.name + " invited you to" : "You're invited to"),
      el("h1", {}, night ? night.title : crew.name), el("div", { class: "bar" }),
      nightCard,
      night ? null : el("p", { class: "muted" }, "Crew keeps track of who's in for your group's regular nights. No app needed."),
      el("div", { class: "section" }, el("div", { class: "section-head" }, el("span", { class: "n" }, "01"), kicker("Which one is you?", "ink")), list),
      el("div", { class: "section stack" }, nameBlock, joinButton, error,
        el("p", { class: "meta" }, "By joining you agree to the ", el("a", { href: "terms.html" }, "Terms"),
          " and ", el("a", { href: "privacy.html" }, "Privacy policy"), ".")),
      appBlock(false),
    );
  }

  // ---------- the app ----------
  // "Get Crew for iPhone" copies the invite (and, once you've joined, a one-time code that brings
  // you over as the same person), then opens the App Store. After installing, the app's
  // "Paste invite" picks it up. "Open the app" does the same when Crew is already installed.
  const APP_STORE = cfg.appStoreURL || "https://apps.apple.com/app/id6847851746";

  async function inviteLink(joined) {
    let link = location.origin + location.pathname + "?c=" + code;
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
    const note = el("p", { class: "meta", hidden: true });
    const get = el("button", { class: "ink-btn" }, "Get Crew for iPhone");
    const open = el("button", { class: "outline-btn" }, "Already have it? Open Crew");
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
    return el("div", { class: "section stack" },
      el("div", { class: "section-head" }, kicker("On iPhone?", "ink")),
      el("p", { class: "muted" }, joined
        ? "Continue in the app as yourself, with reminders, the widget and your crew's chapters. Your answers and photos come with you."
        : "Join in the app instead for reminders, the widget and your crew's chapters."),
      get, open, note);
  }

  function legal() {
    return el("p", { class: "meta" }, el("a", { href: "privacy.html" }, "Privacy"), " · ",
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
      const [rsvps, photos] = await Promise.all([
        db.from("rsvps").select("hangout_id,member_id,status").in("hangout_id", ids),
        db.from("photos").select("id,hangout_id,member_id,path,created_at").in("hangout_id", ids).eq("deleted", false).order("created_at"),
      ]);
      state.rsvps = rsvps.data || [];
      state.photos = photos.data || [];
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
    }
    drawCrew();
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
    let n = 0;
    const head = (title, trailing) => el("div", { class: "section-head" },
      el("span", { class: "n" }, String(++n).padStart(2, "0")), kicker(title, "ink"),
      trailing ? el("span", { class: "kicker", style: "margin-left:auto" }, trailing) : null);

    if (linked) sections.push(el("div", { class: "section" }, head(linked.cancelled ? "This night (cancelled)" : "This night"), drawHangout(linked)));
    if (drops.length) sections.push(el("div", { class: "section" }, head("Photo drop open"), drops.map(drawHangout)));
    sections.push(el("div", { class: "section" }, head(linked ? "Also coming up" : "Coming up", upcoming.length ? String(upcoming.length) : null),
      upcoming.length ? upcoming.map(drawHangout) : el("p", { class: "muted" }, "Nothing on the calendar yet.")));

    render(
      kicker(me ? "Hi " + me.name.split(" ")[0] : "Crew"), el("h1", {}, state.crewName), el("div", { class: "bar" }),
      kicker(state.people.length + " people"),
      sections,
      appBlock(true),
      el("footer", { class: "stack" }, el("div", { class: "rule" }),
        el("p", { class: "muted" }, "Bookmark this page to answer next time."),
        legal()),
    );
  }

  function drawHangout(h) {
    const plan = state.plans[h.plan_id];
    const answers = state.rsvps.filter((r) => r.hangout_id === h.id);
    const mine = answers.find((r) => r.member_id === state.memberId);
    const going = answers.filter((r) => r.status === "in").map((r) => nameOf(r.member_id)).sort((a, b) => a.localeCompare(b));
    const now = Date.now();
    const started = new Date(h.starts_at).getTime() <= now;
    const photos = state.photos.filter((p) => p.hangout_id === h.id);
    const q = started ? null : quorum(plan, h, going.length, now);
    const clock = (t) => new Date(t).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
    const quorumLine = q ? el("p", { class: "kicker" + (q.state === "off" ? "" : " accent") },
      q.label + " · " + going.length + " of " + plan.min_in + " in" + (q.deadline ? " · decides " + clock(q.deadline) : "")) : null;
    const anyway = q && q.state === "off" && h.decision === "off"
      ? el("button", { class: "outline-btn", onclick: () => itsOnAnyway(h) }, "It's on anyway") : null;

    const rsvp = started ? null : el("div", { class: "rsvp", role: "group", "aria-label": "Your answer" },
      STATUSES.map(([value, label]) => el("button", {
        class: (mine && mine.status === value ? "on " : "") + value, "aria-pressed": mine && mine.status === value ? "true" : "false",
        onclick: () => answer(h, mine && mine.status === value ? "" : value),
      }, label)));

    let upload = null;
    if (dropOpen(h, now)) {
      const input = el("input", { type: "file", accept: "image/*", multiple: true, onchange: (e) => addPhotos(h, e.target.files) });
      upload = el("label", { class: "upload" }, input, el("span", {}, "+ Add your photos"));
    }

    return el("div", { class: "hangout" },
      el("p", { class: "kicker accent" }, when(h.starts_at)),
      el("h2", {}, (plan.emoji ? plan.emoji + " " : "") + plan.title),
      plan.place ? el("p", { class: "meta" }, plan.place, " · ",
        el("a", { href: directions(plan.place), target: "_blank", rel: "noopener" }, "Directions")) : null,
      h.note ? el("p", { class: "note" }, "“" + h.note + "”") : null,
      quorumLine,
      anyway,
      rsvp,
      el("p", { class: "who" }, going.length ? going.join(", ") + " · " + tally(answers) : tally(answers)),
      photos.length ? el("div", { class: "photos" }, photos.map((p) => state.photoURLs[p.path]
        ? el("img", { src: state.photoURLs[p.path], alt: "Photo from " + nameOf(p.member_id), loading: "lazy" }) : null)) : null,
      upload,
    );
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
        const jpeg = await toJPEG(file);
        const up = await db.storage.from("photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
        if (up.error) throw up.error;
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
    const note = el("p", { class: "error", role: "alert" }, message);
    root.prepend(note);
    setTimeout(() => note.remove(), 5000);
  }

  // Refresh when the page comes back to the front, so answers stay current.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.memberId) load().catch(console.error);
  });

  main();
})();
