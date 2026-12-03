// PARSH'S Diner — the live Open / Closed sign (top bar).
// The hours are NOT written here. They are read from the "openingHoursSpecification"
// in the details for Google (index.html). Change them there.
// - Always India time (Asia/Kolkata), not the visitor's own clock.
// - Works with different hours per day, and hours that run past midnight.
// - Checks again every 60 seconds. If anything is wrong, the sign stays hidden:
//   better no sign than a wrong one. It knows nothing about holidays.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY = 24 * 60; // minutes
const WEEK = 7 * DAY;
const SOON = 30; // "closing soon" in the last 30 minutes

function toMinutes(text) {
  const parts = String(text).split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (parts.length < 2 || !(h >= 0 && h <= 24) || !(m >= 0 && m < 60)) throw new Error("Bad time: " + text);
  return h * 60 + m;
}

// One entry per opening: start and end, in minutes since Sunday 00:00
export function readHours(specs) {
  const list = [];
  for (const spec of [].concat(specs)) {
    const open = toMinutes(spec.opens);
    let close = toMinutes(spec.closes);
    if (close <= open) close += DAY; // closes after midnight
    for (const name of [].concat(spec.dayOfWeek)) {
      const day = DAYS.indexOf(String(name).split("/").pop());
      if (day < 0) throw new Error("Bad day: " + name);
      list.push({ start: day * DAY + open, end: day * DAY + close });
    }
  }
  if (!list.length) throw new Error("No hours");
  return list;
}

// India's day and time now, in minutes since Sunday 00:00
export function indiaNow(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  return DAYS.indexOf(get("weekday")) * DAY + Number(get("hour")) * 60 + Number(get("minute"));
}

// 1320 → "10 PM", 630 → "10:30 AM"
function clock(minutes) {
  const t = minutes % DAY;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
}

export function openStatus(hours, now) {
  // "now + WEEK" also finds a Saturday night that runs into Sunday
  for (const t of [now, now + WEEK]) {
    const slot = hours.find((h) => t >= h.start && t < h.end);
    if (!slot) continue;
    const soon = slot.end - t <= SOON;
    return soon
      ? { state: "soon", short: "Closing", full: `CLOSING SOON · at ${clock(slot.end)}` }
      : { state: "open", short: "Open", full: `OPEN NOW · till ${clock(slot.end)}` };
  }
  const wait = (h) => (h.start - now + WEEK) % WEEK;
  const next = hours.reduce((a, b) => (wait(b) < wait(a) ? b : a));
  const daysAway = Math.floor(((now % DAY) + wait(next)) / DAY);
  const day = daysAway === 0 ? "" : daysAway === 1 ? "tomorrow " : DAYS[Math.floor(next.start / DAY)] + " ";
  return { state: "closed", short: "Closed", full: `CLOSED · opens ${day}${clock(next.start)}` };
}

function start() {
  const signs = document.querySelectorAll("[data-open-sign]");
  if (!signs.length) return;

  const show = () => {
    try {
      const data = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
      const status = openStatus(readHours(data.openingHoursSpecification), indiaNow(new Date()));
      for (const sign of signs) {
        sign.dataset.state = status.state;
        sign.querySelector("[data-sign-short]").textContent = status.short;
        sign.querySelector("[data-sign-full]").textContent = status.full;
        sign.hidden = false;
      }
    } catch {
      for (const sign of signs) sign.hidden = true;
    }
  };

  show();
  setInterval(show, 60000);
  // phones pause timers in the background: check again when the visitor returns
  document.addEventListener("visibilitychange", () => document.hidden || show());
}

if (typeof document !== "undefined") start();
