"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { fmtMoney, fmtStay, parseDay, toDay, todayInMaldives } from "@/lib/format";
import { Done, Field, messageOf, send } from "./form";

type Room = { id: number; name: string; basePrice: string; maxGuests: number };
type Check = { available: boolean; unconfirmed?: boolean; pricing?: { roomTotal: string; nights: number } };
const BLANK = { roomTypeId: "", checkIn: "", checkOut: "", numGuests: "2", guestName: "", guestEmail: "", guestPhone: "", guestCountry: "", specialRequests: "" };

export default function BookingForm({ businessId, placeName, rooms }: { businessId: number; placeName: string; rooms: Room[] }) {
  const blank = { ...BLANK, roomTypeId: rooms.length === 1 ? String(rooms[0].id) : "" };
  const [form, setForm] = useState(blank);
  const [check, setCheck] = useState<{ key: string; result: Check } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ referenceId: string; stay: string } | null>(null);
  const set = (patch: Partial<typeof BLANK>) => setForm((f) => ({ ...f, ...patch }));

  const room = rooms.find((r) => String(r.id) === form.roomTypeId);
  const maxGuests = room?.maxGuests ?? 10;
  const datesOk = !!form.checkIn && form.checkOut > form.checkIn;
  const country = form.guestCountry.trim().toLowerCase();
  const nationality = ["maldives", "maldivian"].includes(country) ? country : "";
  const key = room && datesOk ? `${room.id}|${form.checkIn}|${form.checkOut}|${nationality}` : "";
  const result = check?.key === key ? check.result : null;

  useEffect(() => {
    if (!key) return;
    const [roomTypeId, checkIn, checkOut, who] = key.split("|");
    let current = true;
    send<Check>(`/api/availability/check?${new URLSearchParams({ roomTypeId, checkIn, checkOut, nationality: who })}`)
      .then((r) => { if (current) setCheck({ key, result: r }); }, () => {});
    return () => { current = false; };
  }, [key]);

  const dayAfter = (day: string) => { const d = parseDay(day); d.setDate(d.getDate() + 1); return toDay(d); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const { referenceId } = await send<{ referenceId: string }>("/api/bookings", "POST", { ...form, numGuests: Math.min(Number(form.numGuests), maxGuests), businessId, roomTypeId: form.roomTypeId || undefined, numRooms: 1 });
      setDone({ referenceId, stay: fmtStay(form.checkIn, form.checkOut) });
      setForm(blank);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <Done>
        <div className="note good"><strong>Request sent to {placeName}.</strong> It isn&apos;t confirmed until they accept it.</div>
        <div><p className="muted">Your booking reference</p><p className="ref">{done.referenceId}</p><p>{done.stay}</p></div>
        <p>Save this reference. You need it with your email address to check, change or cancel the booking.</p>
        <div className="btns"><Link className="btn green" href={`/booking/${done.referenceId}`}>View booking</Link><button className="btn line" onClick={() => setDone(null)}>New request</button></div>
      </Done>
    );
  }

  return (
    <form onSubmit={submit}>
      {rooms.length > 0 && (
        <Field label="Room">{(id) => (
          <select id={id} required value={form.roomTypeId} onChange={(e) => set({ roomTypeId: e.target.value })}>
            <option value="">Choose a room</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}, from {fmtMoney(r.basePrice)} a night</option>)}
          </select>)}</Field>
      )}
      <div className="pair">
        <Field label="Check-in">{(id) => <input id={id} type="date" required min={todayInMaldives()} value={form.checkIn} onChange={(e) => set({ checkIn: e.target.value, ...(e.target.value && form.checkOut <= e.target.value ? { checkOut: dayAfter(e.target.value) } : {}) })} />}</Field>
        <Field label="Check-out">{(id) => <input id={id} type="date" required min={form.checkIn ? dayAfter(form.checkIn) : todayInMaldives()} value={form.checkOut} onChange={(e) => set({ checkOut: e.target.value })} />}</Field>
      </div>
      {key && (
        <div className={`note ${result ? (result.available ? "good" : "bad") : ""}`} role="status">
          {!result ? "Checking dates"
            : !result.available ? "No rooms are free on those dates. Try different dates."
            : <><strong>{fmtMoney(result.pricing?.roomTotal)}</strong> for {result.pricing?.nights} {result.pricing?.nights === 1 ? "night" : "nights"}. {result.unconfirmed ? `${placeName} will confirm if it's free.` : "This room is free."}</>}
        </div>
      )}
      <div className="pair">
        <Field label="Guests">{(id) => (
          <select id={id} value={Number(form.numGuests) > maxGuests ? String(maxGuests) : form.numGuests} onChange={(e) => set({ numGuests: e.target.value })}>
            {Array.from({ length: maxGuests }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>)}</Field>
        <Field label="Country">{(id) => <input id={id} required maxLength={100} autoComplete="country-name" value={form.guestCountry} onChange={(e) => set({ guestCountry: e.target.value })} />}</Field>
      </div>
      <Field label="Name">{(id) => <input id={id} required maxLength={100} autoComplete="name" value={form.guestName} onChange={(e) => set({ guestName: e.target.value })} />}</Field>
      <div className="pair">
        <Field label="Email">{(id) => <input id={id} type="email" required autoComplete="email" value={form.guestEmail} onChange={(e) => set({ guestEmail: e.target.value })} />}</Field>
        <Field label="Phone or WhatsApp">{(id) => <input id={id} type="tel" required maxLength={30} autoComplete="tel" value={form.guestPhone} onChange={(e) => set({ guestPhone: e.target.value })} />}</Field>
      </div>
      <Field label="Anything we should know?" optional>{(id) => <textarea id={id} rows={3} maxLength={2000} value={form.specialRequests} onChange={(e) => set({ specialRequests: e.target.value })} />}</Field>
      {error && <div className="note bad" role="alert">{error}</div>}
      <button className="btn" disabled={sending || result?.available === false}>{sending ? "Sending" : "Request booking"}</button>
      <p className="muted">You don&apos;t pay now. {placeName} replies to confirm.</p>
    </form>
  );
}
