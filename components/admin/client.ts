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

export * from "@/lib/format";
