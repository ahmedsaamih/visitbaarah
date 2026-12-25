"use client";

import { useState, type FormEvent } from "react";
import { Done, Field, messageOf, send } from "./form";

const BLANK = { name: "", email: "", phone: "", message: "", preferredDate: "", website: "" };

/** Message to one place, or a general question when there is no place. */
export default function MessageForm({ place }: { place?: { id: number; name: string } }) {
  const [form, setForm] = useState(BLANK);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof BLANK>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setState("sending");
    try {
      await send("/api/businesses/inquire", "POST", { ...form, businessId: place?.id });
      setForm(BLANK);
      setState("sent");
    } catch (err) {
      setError(messageOf(err));
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <Done>
        <div className="note good"><strong>Message sent.</strong> We&apos;ll reply by email or phone.</div>
        <div><button className="btn line" onClick={() => setState("idle")}>Send another</button></div>
      </Done>
    );
  }
  return (
    <form onSubmit={submit}>
      <Field label="Name">{(id) => <input id={id} required maxLength={100} autoComplete="name" value={form.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
      <div className="pair">
        <Field label="Email">{(id) => <input id={id} type="email" autoComplete="email" required={!form.phone} value={form.email} onChange={(e) => set({ email: e.target.value })} />}</Field>
        <Field label="Phone or WhatsApp" optional={!!form.email}>{(id) => <input id={id} type="tel" maxLength={30} autoComplete="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />}</Field>
      </div>
      <Field label={place ? "Date" : "Travel date"} optional>{(id) => <input id={id} type="date" value={form.preferredDate} onChange={(e) => set({ preferredDate: e.target.value })} />}</Field>
      <Field label="Message">{(id) => <textarea id={id} rows={5} required maxLength={4000} value={form.message} onChange={(e) => set({ message: e.target.value })} />}</Field>
      <div className="trap" aria-hidden="true"><input tabIndex={-1} autoComplete="off" aria-label="Leave empty" value={form.website} onChange={(e) => set({ website: e.target.value })} /></div>
      {error && <div className="note bad" role="alert">{error}</div>}
      <button className="btn green" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Send message"}</button>
    </form>
  );
}
