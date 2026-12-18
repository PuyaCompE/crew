// Crew's rules for the web page, the same as the app's (Crew/Core/CrewPlus.swift, RecurrenceRule.swift and
// CrewStore+Ideas.swift): who has a spot, whose turn it is, each person's share, and which date is winning.
// Pure functions, so tests/e2e/rules_test.js runs them in Node.
(function (root) {
  "use strict";

  // ---------- Spots & waitlist: the first to say Going get the spots; the rest wait in line. ----------
  // going: [{ member, since }] where since is when they said Going (an ISO time).
  function lineup(going, limit) {
    const ordered = going.slice().sort((a, b) => {
      const t = new Date(a.since).getTime() - new Date(b.since).getTime();
      return t !== 0 ? t : (a.member.toUpperCase() < b.member.toUpperCase() ? -1 : a.member.toUpperCase() > b.member.toUpperCase() ? 1 : 0);
    }).map((a) => a.member);
    if (!(limit > 0) || ordered.length <= limit) return { inside: ordered, waitlist: [] };
    return { inside: ordered.slice(0, limit), waitlist: ordered.slice(limit) };
  }

  // A night's spots: the plan's limit, unless this night was opened up (0 = no limit).
  function spotsLimit(plan, hangout) {
    if (!(plan.max_going > 0)) return 0;
    return hangout.max_going || plan.max_going;
  }

  // ---------- Chip in ----------
  // Each person's share, rounded up to the cent so the one who paid isn't short.
  function share(totalCents, people) {
    if (!(totalCents > 0) || !(people > 0)) return 0;
    return Math.ceil(totalCents / people);
  }
  function money(cents) {
    return "$" + (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
  }
  const amount = (cents) => Math.floor(cents / 100) + "." + String(cents % 100).padStart(2, "0");
  function venmoURL(handle, cents, note) {
    const user = String(handle || "").trim().replace(/^@+/, "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30);
    if (!user || !(cents > 0)) return null;
    return "https://venmo.com/" + user + "?txn=pay&amount=" + amount(cents) + "&note=" + encodeURIComponent(note);
  }
  function cashAppURL(tag, cents) {
    const cashtag = String(tag || "").trim().replace(/^\$+/, "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
    return cashtag && cents > 0 ? "https://cash.app/$" + cashtag + "/" + amount(cents) : null;
  }
  function paypalURL(name, cents) {
    const user = String(name || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
    return user && cents > 0 ? "https://paypal.me/" + user + "/" + amount(cents) + "USD" : null;
  }

  // ---------- Whose turn ----------
  // Local calendar parts of an instant in a time zone.
  function parts(date, timeZone) {
    const f = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
    const p = {};
    for (const x of f.formatToParts(date)) if (x.type !== "literal") p[x.type] = Number(x.value);
    return p;
  }
  // The instant of a local date and time in a time zone.
  function instant(y, m, d, hour, minute, timeZone) {
    const guess = Date.UTC(y, m - 1, d, hour, minute);
    let t = guess;
    for (let i = 0; i < 3; i++) {
      const p = parts(new Date(t), timeZone);
      const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
      t += guess - shown;
    }
    return t;
  }
  const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400e3); // days since 1970, local date
  function fromDayNumber(n) {
    const date = new Date(n * 86400e3);
    return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
  }
  const weekday = (n) => new Date(n * 86400e3).getUTCDay() + 1; // 1 = Sunday … 7 = Saturday
  const weekStart = (n) => n - (weekday(n) - 1); // weeks start on Sunday, as in the US calendar
  function isWeek(monthWeek, n) {
    const { y, m, d } = fromDayNumber(n);
    if (monthWeek === -1) return d + 7 > new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Math.floor((d - 1) / 7) + 1 === monthWeek;
  }

  // Start times of a plan's repeating schedule in [from, through], like RecurrenceRule.occurrences.
  function occurrences(plan, from, through, limit) {
    const tz = plan.time_zone || "America/Los_Angeles";
    const weekdays = plan.weekdays || [];
    const interval = Math.max(1, plan.interval_weeks || 1);
    const monthWeek = [1, 2, 3, 4, -1].includes(plan.month_week) ? plan.month_week : 0;
    if (!weekdays.length || from > through) return [];
    const startParts = parts(new Date(plan.start_date), tz);
    const seriesDay = dayNumber(startParts.year, startParts.month, startParts.day);
    const anchorWeek = weekStart(seriesDay);
    const fromParts = parts(new Date(from), tz);
    const throughParts = parts(new Date(through), tz);
    let day = Math.max(seriesDay, dayNumber(fromParts.year, fromParts.month, fromParts.day));
    const lastDay = dayNumber(throughParts.year, throughParts.month, throughParts.day);
    const result = [];
    for (let guard = 0; day <= lastDay && result.length < (limit || 200) && guard < 2000; guard++, day++) {
      if (!weekdays.includes(weekday(day))) continue;
      if (monthWeek) {
        if (!isWeek(monthWeek, day)) continue;
      } else if (Math.round((weekStart(day) - anchorWeek) / 7) % interval !== 0) {
        continue;
      }
      const { y, m, d } = fromDayNumber(day);
      const start = instant(y, m, d, plan.hour, plan.minute, tz);
      if (start < from || start > through) continue;
      if (start < new Date(plan.start_date).getTime() && day !== seriesDay) continue;
      result.push(start);
    }
    return result;
  }

  // Which turn a night is (0 for the first night on or after the rotation's start), or null.
  function rotationIndex(plan, nightStart) {
    const start = new Date(plan.rotation_start).getTime();
    const night = new Date(nightStart).getTime();
    if (!(night >= start)) return null;
    const dates = occurrences(plan, start, night, 1000);
    const i = dates.findIndex((t) => Math.abs(t - night) < 60e3);
    return i < 0 ? null : i;
  }

  // Who's up: a swap wins; otherwise the next in order, and if they can't go, the next one who can covers.
  function turn(order, index, cantGo, swap) {
    if (swap) return { member: swap, coveringFor: null, isSwap: true };
    if (!order.length || index === null || index < 0) return null;
    const scheduled = order[index % order.length];
    if (!cantGo.has(scheduled)) return { member: scheduled, coveringFor: null, isSwap: false };
    for (let step = 1; step < order.length; step++) {
      const candidate = order[(index + step) % order.length];
      if (!cantGo.has(candidate)) return { member: candidate, coveringFor: scheduled, isSwap: false };
    }
    return { member: scheduled, coveringFor: null, isSwap: false };
  }

  // Whose turn a night is, from its plan, the people still in the crew (ids) and who can't go.
  function nightTurn(plan, hangout, liveIds, cantGo) {
    const repeating = !plan.one_off_at;
    const order = (plan.rotation_members || []).filter((id) => liveIds.has(id));
    if (!plan.rotation_label || !(plan.rotation_members || []).length || !repeating) return null;
    const swap = hangout.turn_member && liveIds.has(hangout.turn_member) ? hangout.turn_member : null;
    const index = plan.rotation_start ? rotationIndex(plan, hangout.starts_at) : null;
    if (!swap && index === null) return null;
    const pick = turn(order, index === null ? 0 : index, cantGo, swap);
    return pick ? Object.assign({ role: plan.rotation_label }, pick) : null;
  }

  // ---------- When works? ----------
  const same = (a, b) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 1000;
  // votes: [{ option_at, answer }] from people still in the crew. Works counts most; can't counts against.
  function tally(options, votes) {
    return options.map((option) => votes.filter((v) => same(v.option_at, option)).reduce((t, v) => {
      if (v.answer === "in") t.works += 1; else if (v.answer === "maybe") t.maybe += 1; else if (v.answer === "out") t.cant += 1;
      return t;
    }, { works: 0, maybe: 0, cant: 0 }));
  }
  const score = (t) => t.works * 2 + t.maybe - t.cant * 2;
  // The date most people can do (the earliest if tied); null while no one has voted.
  function best(options, tallies) {
    if (!tallies.some((t) => t.works + t.maybe + t.cant > 0)) return null;
    let pick = null;
    options.forEach((option, i) => {
      const s = score(tallies[i]);
      const time = new Date(option).getTime();
      if (pick === null || s > pick.s || (s === pick.s && time < pick.time)) pick = { option, s, time };
    });
    return pick.option;
  }

  // ---------- A crew's emoji ----------
  const KIT_EMOJI = { run: "🏃", pickleball: "🏓", hoops: "🏀", hike: "🥾", supper: "🍝", games: "🎲", books: "📚", other: "🎉" };
  function crewEmoji(kit) {
    const raw = String(kit || "other");
    if (raw.startsWith("other:")) return raw.slice(6) || "🎉";
    return KIT_EMOJI[raw] || "🎉";
  }

  const api = { lineup, spotsLimit, share, money, venmoURL, cashAppURL, paypalURL, occurrences, rotationIndex, turn,
    nightTurn, tally, best, same, crewEmoji };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CrewRules = api;
})(typeof window !== "undefined" ? window : globalThis);
