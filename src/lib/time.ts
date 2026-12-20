/**
 * Time-zone arithmetic for the shell. The organizer types a date and time in their exchange's zone;
 * the core works in milliseconds since the epoch (SPEC.md). No library: Intl knows every zone.
 */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The create form's starting dates, so nobody has to open two date pickers before they can create (the
 * Search ads drop-off, 2026-12-11). Both are editable. The draw is three days out; the party is
 * December 24 when that is one to six weeks after the draw. Closer to Christmas, while December 24 is
 * still two or more days away, the party stays December 24 and the draw moves up to leave a day or more
 * before it (most December organizers pick December 24 or 25, a few days out; 2026-12-20). Otherwise
 * the party is ten days after the draw. `today` is the organizer's own calendar date, read in the browser, as `YYYY-MM-DD`.
 */
export function defaultSchedule(today: string): {
  drawDate: string;
  partyDate: string;
} {
  const m = DATE.exec(today);
  if (!m) return { drawDate: "", partyDate: "" };
  const day = (y: number, mo: number, d: number) =>
    new Date(Date.UTC(y, mo - 1, d));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const y = Number(m[1]);
  const draw = day(y, Number(m[2]), Number(m[3]) + 3);
  const christmasEve = day(draw.getUTCFullYear(), 12, 24);
  const weekAfterDraw = day(
    draw.getUTCFullYear(),
    draw.getUTCMonth() + 1,
    draw.getUTCDate() + 7,
  );
  const sixWeeksAfterDraw = day(
    draw.getUTCFullYear(),
    draw.getUTCMonth() + 1,
    draw.getUTCDate() + 42,
  );
  const twoDaysOut = day(y, Number(m[2]), Number(m[3]) + 2);
  if (christmasEve < weekAfterDraw && christmasEve >= twoDaysOut) {
    const dayBefore = day(christmasEve.getUTCFullYear(), 12, 23);
    return { drawDate: iso(draw < dayBefore ? draw : dayBefore), partyDate: iso(christmasEve) };
  }
  const party =
    christmasEve >= weekAfterDraw && christmasEve <= sixWeeksAfterDraw
      ? christmasEve
      : day(
          draw.getUTCFullYear(),
          draw.getUTCMonth() + 1,
          draw.getUTCDate() + 10,
        );
  return { drawDate: iso(draw), partyDate: iso(party) };
}
const TIME = /^(\d{2}):(\d{2})$/;

function isValidZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** What a wall clock in `timeZone` reads at instant `ms`, written as if it were UTC. */
function wallClockAsUtc(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(ms));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
}

/** The instant at which `timeZone`'s wall clock reads `date` (YYYY-MM-DD) `time` (HH:MM). NaN if invalid. */
export function zonedToInstant(
  date: string,
  time: string,
  timeZone: string,
): number {
  const d = DATE.exec(date);
  const t = TIME.exec(time);
  if (!d || !t || !isValidZone(timeZone)) return NaN;
  const [y, mo, da, h, mi] = [
    Number(d[1]),
    Number(d[2]),
    Number(d[3]),
    Number(t[1]),
    Number(t[2]),
  ];
  if (mo < 1 || mo > 12 || h > 23 || mi > 59) return NaN;
  const guess = Date.UTC(y, mo - 1, da, h, mi);
  if (new Date(guess).getUTCDate() !== da) return NaN; // e.g. 2026-02-30
  // Two passes settle the offset in force at the target instant, including on a DST change day.
  const first = guess - (wallClockAsUtc(guess, timeZone) - guess);
  return guess - (wallClockAsUtc(first, timeZone) - first);
}

/**
 * "Monday, December 21" (date), "Monday, December 21 at 7:00 PM PST" (long) or "Mon, Dec 21" (short, for
 * the share card's ticket), in `timeZone`.
 */
/** 1 → "1st", 2 → "2nd", 3 → "3rd", 11 → "11th", 23 → "23rd". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/**
 * "long": "Wednesday, December 23 at 7:00 PM PST"; "date": "Wednesday, December 23"; "dateOrdinal":
 * "Wednesday, December 23rd" (Connor, 2026-12-20, for the group-chat message); "short": "Wed, Dec 23".
 */
export function formatInstant(
  ms: number,
  timeZone: string,
  style: "long" | "date" | "dateOrdinal" | "short",
): string {
  if (style === "short") {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(ms);
  }
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(ms);
  if (style === "date") return date;
  if (style === "dateOrdinal") {
    const day = Number(
      new Intl.DateTimeFormat("en-US", { timeZone, day: "numeric" }).format(ms),
    );
    return date.replace(/\d+$/, ordinal(day));
  }
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  })
    .format(ms)
    .replace(/ /g, " ");
  return `${date} at ${time}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const plural = (n: number, unit: string) =>
  `${n} ${unit}${n === 1 ? "" : "s"} ago`;

/** "just now", "5 minutes ago", "3 hours ago", "yesterday", "2 days ago". */
export function agoLabel(then: number, now: number): string {
  const diff = now - then;
  if (diff < MINUTE) return "just now";
  if (diff < HOUR) return plural(Math.floor(diff / MINUTE), "minute");
  if (diff < DAY) return plural(Math.floor(diff / HOUR), "hour");
  if (diff < 2 * DAY) return "yesterday";
  return plural(Math.floor(diff / DAY), "day");
}
