/** Browser helpers shared by every admin page: API calls, photo uploads and formatting. */

export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    const isForm = body instanceof FormData;
    res = await fetch(url, {
      method,
      cache: "no-store",
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && !window.location.pathname.startsWith("/admin/login")) {
    window.location.href = "/admin/login";
  }
  if (!res.ok) {
    throw new Error(data?.error || (res.status === 413 ? "That file is too large." : "Something went wrong. Please try again."));
  }
  if (method !== "GET") window.dispatchEvent(new Event("admin:changed"));
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

/** Shrink a photo in the browser. Vercel refuses uploads over 4.5 MB, which most phone photos exceed. */
async function compress(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // transparent PNGs would otherwise turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("empty"))), "image/jpeg", 0.82)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadPhoto(file: File, entityType: string, entityId = 0) {
  let blob: Blob;
  try {
    blob = await compress(file);
  } catch {
    throw new Error(`"${file.name}" can't be read. Use a JPG or PNG photo.`);
  }
  const form = new FormData();
  form.append("file", blob, `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`);
  form.append("entity_type", entityType);
  form.append("entity_id", String(entityId));
  form.append("type", "image");
  form.append("content_type", "image/jpeg");
  return api<{ id: number; url: string }>("/api/admin/media/upload", "POST", form);
}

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
