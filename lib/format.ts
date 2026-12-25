/** Dates, money and phone links, shared by the public site and the admin. */

/* ── Dates: "YYYY-MM-DD" values are calendar days, never shifted by time zone ── */

export function parseDay(day: string) {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function toDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export const todayInMaldives = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Indian/Maldives" }).format(new Date());
export const nightsBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const dayMonthYear = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const fmtDay = (day: string) => dayMonthYear.format(parseDay(day));
export function fmtStay(checkIn: string, checkOut: string) {
  const n = nightsBetween(checkIn, checkOut);
  const start = checkIn.slice(0, 4) === checkOut.slice(0, 4) ? dayMonth.format(parseDay(checkIn)) : fmtDay(checkIn);
  return `${start} – ${fmtDay(checkOut)}, ${n} ${n === 1 ? "night" : "nights"}`;
}
export const fmtWhen = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Indian/Maldives" }).format(new Date(iso));
export function fmtMoney(value: string | number | null | undefined) {
  const n = Number(value ?? 0);
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** WhatsApp needs an international number; bare 7-digit numbers are Maldivian. */
export function whatsappLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 7 ? `960${digits}` : digits.replace(/^00/, "")}`;
}

const UNITS: Record<string, string> = { per_person: "per person", per_hour: "per hour", per_session: "per session", flat: "" };
export const unitLabel = (unit: unknown) => UNITS[String(unit)] ?? "";
