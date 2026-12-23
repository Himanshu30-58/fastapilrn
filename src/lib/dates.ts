/**
 * Calendar date helpers locked strictly to India Standard Time (Asia/Kolkata).
 * All dates stored in PostgreSQL and passed in URLs use YYYY-MM-DD format.
 */

export const IST_TIMEZONE = "Asia/Kolkata";
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const istHourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST_TIMEZONE,
  hour: "2-digit",
  hourCycle: "h23",
});

const istDisplayDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const istDisplayShortFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

const istDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIMEZONE,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Returns today's date in Asia/Kolkata as YYYY-MM-DD. */
export function getTodayIST(now: Date = new Date()): string {
  return istDateFormatter.format(now);
}

/** Returns the current hour (0-23) in Asia/Kolkata. */
export function getCurrentHourIST(now: Date = new Date()): number {
  return Number.parseInt(istHourFormatter.format(now), 10);
}

/**
 * Returns true between 12:00 am and 1:59 am IST so the UI can gently remind
 * the user to select Yesterday when logging the 11 pm–1 am lobby after midnight.
 */
export function isAfterMidnightWindowIST(now: Date = new Date()): boolean {
  const hour = getCurrentHourIST(now);
  return hour >= 0 && hour < 2;
}

/** Validates that a string is a real calendar date formatted as YYYY-MM-DD. */
export function isValidDateString(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Adds (or subtracts) calendar days from a YYYY-MM-DD string safely in UTC. */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Returns yesterday's date in Asia/Kolkata as YYYY-MM-DD. */
export function getYesterdayIST(now: Date = new Date()): string {
  return shiftDateString(getTodayIST(now), -1);
}

/** Formats YYYY-MM-DD as "Wed, 23 Dec 2026". */
export function formatDateDisplay(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  return istDisplayDateFormatter.format(new Date(Date.UTC(y, m - 1, d)));
}

/** Formats YYYY-MM-DD as "23 Dec". */
export function formatDateShort(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  return istDisplayShortFormatter.format(new Date(Date.UTC(y, m - 1, d)));
}

/** Formats a UTC timestamp in IST as "23 Dec, 10:45 pm". */
export function formatDateTimeIST(value: Date | string): string {
  const dt = typeof value === "string" ? new Date(value) : value;
  return istDateTimeFormatter.format(dt);
}
