"use client";

import { useState, type FormEvent } from "react";
import { fmtDay, fmtMoney, nightsBetween, parseDay, toDay, todayInMaldives } from "@/lib/format";
import { Done, Field, messageOf, send } from "./form";

type Booking = {
  referenceId: string; guestName: string; status: string; checkIn: string; checkOut: string; numGuests: number; totalAmount: string;
  specialRequests: string | null; rejectionReason: string | null; place: string | null;
  roomType: { name: string; maxGuests: number } | null; cancellationPending: boolean;
};
const STATUS: Record<string, { label: string; tone: string; text: string }> = {
  pending: { label: "Waiting for confirmation", tone: "wait", text: "The guesthouse hasn't confirmed this yet." },
  confirmed: { label: "Confirmed", tone: "yes", text: "Your room is booked." },
  checked_in: { label: "Checked in", tone: "yes", text: "Enjoy your stay." },
  checked_out: { label: "Completed", tone: "", text: "Thank you for staying on Baarah." },
  rejected: { label: "Not accepted", tone: "no", text: "The guesthouse couldn't accept this booking." },
  cancelled: { label: "Cancelled", tone: "no", text: "This booking is cancelled." },
};

export default function BookingLookup({ reference = "" }: { reference?: string }) {
  const [ref, setRef] = useState(reference);
  const [email, setEmail] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "cancel">("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [edit, setEdit] = useState({ checkIn: "", checkOut: "", numGuests: "1", specialRequests: "" });
  const [reason, setReason] = useState("");

  const url = `/api/bookings/${encodeURIComponent(ref.trim().toUpperCase())}`;
  const load = async () => setBooking(await send<Booking>(`${url}?email=${encodeURIComponent(email.trim())}`));
  const run = (work: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const find = run(load);
  const change = run(async () => {
    await send(url, "PATCH", { email, ...edit, numGuests: Number(edit.numGuests) });
    await load();
    setMode("view");
    setNotice("Changes sent. The guesthouse needs to confirm again.");
  });
  const cancel = run(async () => {
    await send(`${url}/cancel`, "POST", { email, reason });
    await load();
    setMode("view");
    setReason("");
    setNotice("Cancellation request sent. The guesthouse will reply.");
  });
  const problem = error && <div className="note bad" role="alert">{error}</div>;

  if (!booking) {
    return (
      <div className="box slim">
        <form onSubmit={find}>
          <Field label="Booking reference">{(id) => <input id={id} required maxLength={20} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="GH1A2B3C" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} />}</Field>
          <Field label="Email used for the booking">{(id) => <input id={id} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          {problem}
          <button className="btn green" disabled={busy}>{busy ? "Looking" : "Find booking"}</button>
        </form>
      </div>
    );
  }

  const status = STATUS[booking.status] ?? STATUS.pending;
  const open = ["pending", "confirmed"].includes(booking.status) && !booking.cancellationPending;
  const nights = nightsBetween(booking.checkIn, booking.checkOut);
  const nextDay = (day: string) => { const d = parseDay(day); d.setDate(d.getDate() + 1); return toDay(d); };
  return (
    <div className="slim stack">
      <Done key={`${booking.status}${booking.cancellationPending}${notice}`}>
        <div><span className={`status ${status.tone}`}>{status.label}</span></div>
        <p>{status.text}</p>
        {booking.rejectionReason && <div className="note">{booking.rejectionReason}</div>}
        {booking.cancellationPending && <div className="note">You asked to cancel. The guesthouse hasn&apos;t replied yet.</div>}
        {notice && <div className="note good">{notice}</div>}
      </Done>
      <dl className="facts">
        <div><dt>Reference</dt><dd>{booking.referenceId}</dd></div>
        <div><dt>Name</dt><dd>{booking.guestName}</dd></div>
        {booking.place && <div><dt>Place</dt><dd>{booking.place}</dd></div>}
        {booking.roomType && <div><dt>Room</dt><dd>{booking.roomType.name}</dd></div>}
        <div><dt>Check-in</dt><dd>{fmtDay(booking.checkIn)}</dd></div>
        <div><dt>Check-out</dt><dd>{fmtDay(booking.checkOut)}</dd></div>
        <div><dt>Nights</dt><dd>{nights}</dd></div>
        <div><dt>Guests</dt><dd>{booking.numGuests}</dd></div>
        <div><dt>Total</dt><dd>{Number(booking.totalAmount) > 0 ? fmtMoney(booking.totalAmount) : "To be confirmed"}</dd></div>
        {booking.specialRequests && <div><dt>Requests</dt><dd>{booking.specialRequests}</dd></div>}
      </dl>
      {open && mode === "view" && (
        <div className="btns">
          <button className="btn line" onClick={() => { setEdit({ checkIn: booking.checkIn, checkOut: booking.checkOut, numGuests: String(booking.numGuests), specialRequests: booking.specialRequests ?? "" }); setError(""); setMode("edit"); }}>Change booking</button>
          <button className="btn danger" onClick={() => { setError(""); setMode("cancel"); }}>Ask to cancel</button>
        </div>
      )}
      {open && mode === "edit" && (
        <div className="box">
          <h2>Change booking</h2>
          <form onSubmit={change}>
            <div className="pair">
              <Field label="Check-in">{(id) => <input id={id} type="date" required min={todayInMaldives()} value={edit.checkIn} onChange={(e) => setEdit({ ...edit, checkIn: e.target.value, checkOut: e.target.value && edit.checkOut <= e.target.value ? nextDay(e.target.value) : edit.checkOut })} />}</Field>
              <Field label="Check-out">{(id) => <input id={id} type="date" required min={edit.checkIn ? nextDay(edit.checkIn) : undefined} value={edit.checkOut} onChange={(e) => setEdit({ ...edit, checkOut: e.target.value })} />}</Field>
            </div>
            <Field label="Guests">{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={booking.roomType?.maxGuests ?? 20} required value={edit.numGuests} onChange={(e) => setEdit({ ...edit, numGuests: e.target.value })} />}</Field>
            <Field label="Requests" optional>{(id) => <textarea id={id} rows={3} maxLength={2000} value={edit.specialRequests} onChange={(e) => setEdit({ ...edit, specialRequests: e.target.value })} />}</Field>
            <p className="muted">New dates can change the price, and the guesthouse must confirm again.</p>
            {problem}
            <div className="btns"><button className="btn green" disabled={busy}>{busy ? "Sending" : "Send changes"}</button><button type="button" className="btn line" onClick={() => setMode("view")}>Keep as it is</button></div>
          </form>
        </div>
      )}
      {open && mode === "cancel" && (
        <div className="box">
          <h2>Ask to cancel</h2>
          <form onSubmit={cancel}>
            <Field label="Why do you need to cancel?">{(id) => <textarea id={id} rows={3} required maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
            {problem}
            <div className="btns"><button className="btn danger" disabled={busy}>{busy ? "Sending" : "Send request"}</button><button type="button" className="btn line" onClick={() => setMode("view")}>Keep booking</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
