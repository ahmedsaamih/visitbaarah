"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function Field({ label, optional, children }: { label: string; optional?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}{optional && <span className="opt"> (optional)</span>}</label>{children(id)}</div>;
}

/** Call our API and throw an error with a message the visitor can act on. */
export async function send<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(res.status < 500 && data?.error ? data.error : "Something went wrong on our side. Please try again.");
  return data as T;
}
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

/** Shown in place of a form once it's sent. Forms are long, so bring the result into view. */
export function Done({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "center" });
  }, []);
  return <div ref={ref} className="form done" role="status" tabIndex={-1}>{children}</div>;
}
