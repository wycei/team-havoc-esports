export const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function fmtDate(iso: string, tz?: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(new Date(iso));
}

export function fmtShortDate(iso: string, tz?: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: tz }).format(new Date(iso));
}

export function fmtTime(iso: string, tz?: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz, timeZoneName: "short" }).format(new Date(iso));
}

export function fmtDateTime(iso: string, tz?: string) {
  return `${fmtDate(iso, tz)} · ${fmtTime(iso, tz)}`;
}

/** Parts of a date in a given timezone, used for datetime-local inputs and calendars. */
export function partsInTz(iso: string, tz: string) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

export function toLocalInput(iso: string, tz: string) {
  const { y, m, d, h, min } = partsInTz(iso, tz);
  return `${y}-${m}-${d}T${h}:${min}`;
}

/** Convert a wall-clock "YYYY-MM-DDTHH:mm" in timezone tz to a UTC ISO string. */
export function fromLocalInput(value: string, tz: string) {
  const [date, time] = value.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = (time ?? "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min);
  // Find the offset of tz at that instant, iterate twice for DST edges.
  let ts = guess;
  for (let i = 0; i < 2; i++) {
    const p = partsInTz(new Date(ts).toISOString(), tz);
    const asUtc = Date.UTC(+p.y, +p.m - 1, +p.d, +p.h, +p.min);
    ts = guess - (asUtc - ts);
  }
  return new Date(ts).toISOString();
}

export const pct = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined || Number.isNaN(v) ? "—" : `${(v * 100).toFixed(digits)}%`;

export const num = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(digits);

export const signed = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(digits)}`;

export function timeZones(): string[] {
  const anyIntl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  const list = anyIntl.supportedValuesOf?.("timeZone") ?? [];
  const base = ["UTC", "Europe/London", "Europe/Paris", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Sao_Paulo", "Asia/Tokyo", "Asia/Singapore", "Australia/Sydney"];
  return Array.from(new Set([localTz(), ...base, ...list]));
}
