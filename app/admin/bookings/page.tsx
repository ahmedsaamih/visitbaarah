"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, fmtDay, fmtMoney, fmtStay, fmtWhen, messageOf, nightsBetween, parseDay, toDay, todayInMaldives, whatsappLink } from "@/components/admin/client";
import Icon from "@/components/admin/icons";
import { AddButton, Chips, ContactButtons, Empty, Field, ListState, PageHead, SearchBox, Sheet, StatusTag, Switch, useFeedback, useList } from "@/components/admin/ui";
import type { Booking, BookingStatus, Business, Room, RoomType } from "@/components/admin/types";

type TabKey = BookingStatus | "closed" | "all";
const TABS: { key: TabKey; label: string }[] = [
  { key: "pending", label: "To confirm" },
  { key: "confirmed", label: "Upcoming" },
  { key: "checked_in", label: "Staying" },
  { key: "checked_out", label: "Past" },
  { key: "closed", label: "Cancelled" },
  { key: "all", label: "All" },
];
const inTab = (b: Booking, tab: TabKey) =>
  tab === "all" || (tab === "closed" ? b.status === "cancelled" || b.status === "rejected" : b.status === tab);
const isManual = (b: Booking) => b.adminNotes === "Manual booking created by admin";
const placeOf = (b: Booking) => [b.business?.name, b.assignedRoom ? `Room ${b.assignedRoom.roomNumber}` : b.roomType?.name].filter(Boolean).join(", ");

export default function AdminBookings() {
  return <Suspense><Bookings /></Suspense>;
}

function Bookings() {
  const params = useSearchParams();
  const router = useRouter();
  const { items, loading, error, reload } = useList<Booking>("/api/admin/bookings");
  const [pickedTab, setTab] = useState<TabKey | null>(() => TABS.find((t) => t.key === params.get("status"))?.key ?? null);
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [openId, setOpenId] = useState<number | null>(() => Number(params.get("id")) || null);
  const [creating, setCreating] = useState(params.get("new") === "1");
  const [filtering, setFiltering] = useState(false);

  const query = search.trim().toLowerCase();
  const matching = useMemo(() => items.filter((b) =>
    (!range.from || b.checkOut >= range.from) && (!range.to || b.checkIn <= range.to) &&
    (!query || [b.guestName, b.guestEmail, b.guestPhone, b.referenceId, b.business?.name].some((v) => v?.toLowerCase().includes(query)))
  ), [items, range, query]);
  const tab = pickedTab ?? (items.some((b) => b.status === "pending") ? "pending" : "confirmed");
  const shown = matching.filter((b) => inTab(b, tab));
  // Stays still to come read soonest first; everything else newest first.
  if (tab === "confirmed" || tab === "checked_in") shown.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const open = items.find((b) => b.id === openId);
  const filtered = !!(range.from || range.to);
  const clearUrl = () => { if (params.size) router.replace("/admin/bookings", { scroll: false }); };

  return (
    <>
      <PageHead title="Bookings"><AddButton onClick={() => setCreating(true)}>New</AddButton></PageHead>
      <div className="toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Search bookings" />
        <button className={`icon-btn line ${filtered ? "on" : ""}`} aria-label={filtered ? "Change date filter" : "Filter by date"} onClick={() => setFiltering(true)}><Icon name="filter" /></button>
        <button className="icon-btn line" aria-label="Download list as CSV" disabled={shown.length === 0} onClick={() => exportCsv(shown)}><Icon name="download" /></button>
      </div>
      <Chips label="Booking status" value={tab} onChange={setTab} options={TABS.map((t) => ({ ...t, count: loading ? undefined : matching.filter((b) => inTab(b, t.key)).length }))} />

      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0}
        empty={<Empty icon="book" title={query || filtered ? "No matching bookings" : "Nothing here"}>
          {(query || filtered) && <button className="btn" onClick={() => { setSearch(""); setRange({ from: "", to: "" }); }}>Clear filters</button>}
        </Empty>}>
        <ul className="list">
          {shown.map((b) => (
            <li key={b.id}>
              <button className="row" onClick={() => setOpenId(b.id)}>
                <span className="body">
                  <span className="title">{b.guestName}</span>
                  <span className="meta">{fmtStay(b.checkIn, b.checkOut)}</span>
                  <span className="meta">{placeOf(b)}</span>
                </span>
                <span className="end"><StatusTag status={b.status} /><span className="num">{fmtMoney(b.totalAmount)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </ListState>

      {open && <BookingSheet key={open.id} booking={open} onClose={() => { setOpenId(null); clearUrl(); }} onChanged={reload} />}
      {creating && <NewBooking onClose={() => { setCreating(false); clearUrl(); }} onCreated={async (b) => { setCreating(false); clearUrl(); setTab("confirmed"); await reload(); setOpenId(b.id); }} />}
      {filtering && <DateFilter range={range} onClose={() => setFiltering(false)} onApply={(r) => { setRange(r); setFiltering(false); }} />}
    </>
  );
}

function DateFilter({ range, onApply, onClose }: { range: { from: string; to: string }; onApply: (r: { from: string; to: string }) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(range);
  const today = parseDay(todayInMaldives());
  const [y, m] = [today.getFullYear(), today.getMonth()];
  const presets = [
    { label: "This month", from: toDay(new Date(y, m, 1)), to: toDay(new Date(y, m + 1, 0)) },
    { label: "Next month", from: toDay(new Date(y, m + 1, 1)), to: toDay(new Date(y, m + 2, 0)) },
    { label: "This year", from: `${y}-01-01`, to: `${y}-12-31` },
  ];
  return (
    <Sheet title="Filter by date" onClose={onClose} footer={
      <>
        <button className="btn" onClick={() => onApply({ from: "", to: "" })}>All dates</button>
        <button className="btn primary" onClick={() => onApply(draft)}>Show bookings</button>
      </>
    }>
      <div className="fields">
        <div className="contact">{presets.map((p) => <button key={p.label} className="btn" onClick={() => onApply(p)}>{p.label}</button>)}</div>
        <div className="pair">
          <Field label="From">{(id) => <input id={id} type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />}</Field>
          <Field label="To">{(id) => <input id={id} type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />}</Field>
        </div>
      </div>
    </Sheet>
  );
}

const DONE: Partial<Record<BookingStatus, string>> = {
  confirmed: "Booking confirmed", rejected: "Booking declined", checked_in: "Guest checked in", checked_out: "Guest checked out", cancelled: "Booking cancelled",
};

function BookingSheet({ booking: b, onClose, onChanged }: { booking: Booking; onClose: () => void; onChanged: () => Promise<void> }) {
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  const rooms = useList<Room>("/api/admin/rooms");
  const roomChoices = rooms.items.filter((r) => r.roomTypeId === b.roomTypeId);
  const canMoveRoom = b.roomTypeId && ["pending", "confirmed", "checked_in"].includes(b.status) && roomChoices.length > 0;
  const review = b.testimonials[0];

  const patch = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      const result = await api<{ emailSent: boolean | null }>(`/api/admin/bookings/${b.id}`, "PATCH", body);
      if (result.emailSent === false) toast(`${done}, but the email to the guest wasn't sent.`, true);
      else toast(result.emailSent ? `${done}. Guest emailed.` : done);
      await onChanged();
    } catch (err) {
      toast(messageOf(err), true);
    } finally {
      setBusy(false);
    }
  };
  const setStatus = (status: BookingStatus, extra = {}) => patch({ status, ...extra }, DONE[status]!);
  const decline = async () => {
    const reason = await confirm({ title: "Decline this booking?", body: "The reason is included in the email to the guest.", action: "Decline", danger: true, input: { label: "Reason (optional)" } });
    if (reason !== null) await setStatus("rejected", { rejectionReason: reason });
  };
  const cancel = async () => {
    if ((await confirm({ title: "Cancel this booking?", body: "The room becomes free again. The guest isn't emailed, so let them know yourself.", action: "Cancel booking", danger: true })) !== null) await setStatus("cancelled");
  };
  const checkOut = async () => {
    if ((await confirm({ title: `Check out ${b.guestName}?`, body: "They'll be emailed a link to leave a review.", action: "Check out" })) !== null) await setStatus("checked_out");
  };

  const footer =
    b.status === "pending" ? <><button className="btn danger" disabled={busy} onClick={decline}>Decline</button><button className="btn primary" disabled={busy} onClick={() => setStatus("confirmed")}>Confirm booking</button></>
    : b.status === "confirmed" ? <><button className="btn danger" disabled={busy} onClick={cancel}>Cancel</button><button className="btn primary" disabled={busy} onClick={() => setStatus("checked_in")}>Check in</button></>
    : b.status === "checked_in" ? <button className="btn primary" disabled={busy} onClick={checkOut}>Check out</button>
    : undefined;

  return (
    <Sheet title={b.guestName} onClose={onClose} footer={footer}>
      <div className="stack">
        <div className="contact" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <StatusTag status={b.status} /><strong className="num" style={{ fontSize: 22 }}>{fmtMoney(b.totalAmount)}</strong>
        </div>
        <ContactButtons phone={b.guestPhone} email={b.guestEmail} whatsapp={b.guestPhone ? whatsappLink(b.guestPhone) : undefined} />
        <dl className="facts">
          <Fact label="Check-in">{fmtDay(b.checkIn)}</Fact>
          <Fact label="Check-out">{fmtDay(b.checkOut)}</Fact>
          <Fact label="Nights">{nightsBetween(b.checkIn, b.checkOut)}</Fact>
          <Fact label="Guests">{b.numGuests}{b.numRooms > 1 ? ` in ${b.numRooms} rooms` : ""}</Fact>
          {b.business && <Fact label="Property">{b.business.name}</Fact>}
          {b.roomType && <Fact label="Room type">{b.roomType.name}</Fact>}
          {b.assignedRoom && !canMoveRoom && <Fact label="Room">{b.assignedRoom.roomNumber}</Fact>}
          {b.addons.map((a) => <Fact key={a.id} label={`${a.addonName} × ${a.quantity}`}>{fmtMoney(a.totalPrice)}</Fact>)}
          <Fact label="Email">{b.guestEmail}</Fact>
          {b.guestPhone && <Fact label="Phone">{b.guestPhone}</Fact>}
          {b.guestCountry && <Fact label="Country">{b.guestCountry}</Fact>}
          <Fact label="Reference">{b.referenceId}</Fact>
          <Fact label="Booked">{fmtWhen(b.createdAt)}{isManual(b) ? ", by admin" : ", on website"}</Fact>
        </dl>
        {canMoveRoom && (
          <Field label="Room">
            {(id) => (
              <select id={id} value={b.assignedRoomId ?? ""} disabled={busy} onChange={(e) => void patch({ assignedRoomId: Number(e.target.value) }, "Room changed")}>
                {!b.assignedRoomId && <option value="">Chosen when you confirm</option>}
                {roomChoices.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}{r.status === "maintenance" ? " (maintenance)" : ""}</option>)}
              </select>
            )}
          </Field>
        )}
        {b.specialRequests && <div className="field"><span className="label">Guest&apos;s request</span><div className="quote">{b.specialRequests}</div></div>}
        {b.status === "rejected" && b.rejectionReason && <div className="field"><span className="label">Reason for declining</span><div className="quote">{b.rejectionReason}</div></div>}
        {b.status === "checked_out" && (
          <div className="field">
            <span className="label">Review</span>
            {review && review.reviewStatus !== "pending"
              ? <div className="quote"><span className="star-text" aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}</span>{"\n"}{review.content}</div>
              : <p className="muted">The guest hasn&apos;t left one yet.</p>}
            {review?.reviewStatus === "submitted" && (
              <button className="btn" disabled={busy} onClick={async () => {
                try {
                  await api(`/api/admin/testimonials/${review.id}`, "PATCH", { reviewStatus: "approved", isPublished: true });
                  toast("Review published");
                  await onChanged();
                } catch (err) { toast(messageOf(err), true); }
              }}>Publish review</button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

const BLANK = {
  businessId: "", roomTypeId: "", assignedRoomId: "", checkIn: "", checkOut: "", numGuests: "2", numRooms: "1",
  guestName: "", guestEmail: "", guestPhone: "", guestCountry: "", totalAmount: "", specialRequests: "", sendCustomerEmail: false,
};

/** Room price for the stay, using date-range rates in the same order as the website. */
function estimate(type: RoomType, checkIn: string, checkOut: string, rooms: number) {
  let total = 0;
  for (const day = parseDay(checkIn); toDay(day) < checkOut; day.setDate(day.getDate() + 1)) {
    const key = toDay(day);
    total += Number(type.seasonalRates.find((r) => key >= r.startDate && key <= r.endDate)?.nightlyRate ?? type.basePrice);
  }
  return total * Math.max(1, rooms);
}

function NewBooking({ onClose, onCreated }: { onClose: () => void; onCreated: (b: Booking) => Promise<void> }) {
  const { toast } = useFeedback();
  const businesses = useList<Business>("/api/admin/businesses");
  const roomTypes = useList<RoomType>("/api/admin/room-types");
  const rooms = useList<Room>("/api/admin/rooms");
  const [f, setF] = useState(BLANK);
  const set = (patch: Partial<typeof BLANK>) => setF((old) => ({ ...old, ...patch }));

  const types = roomTypes.items.filter((t) => !f.businessId || t.businessId === Number(f.businessId) || t.businessId === null);
  const type = types.find((t) => t.id === Number(f.roomTypeId));
  const roomChoices = rooms.items.filter((r) => r.roomTypeId === type?.id);
  const price = type && f.checkIn && f.checkOut > f.checkIn ? estimate(type, f.checkIn, f.checkOut, Number(f.numRooms)) : null;
  const nextDay = (day: string) => { const d = parseDay(day); d.setDate(d.getDate() + 1); return toDay(d); };

  const save = async () => {
    if (!f.businessId && !f.roomTypeId) throw new Error("Choose a property or a room type.");
    const created = await api<Booking & { emailSent: boolean | null }>("/api/admin/bookings", "POST", f);
    if (created.emailSent === false) toast("Booking created, but the email to the guest wasn't sent.", true);
    else toast(created.emailSent ? "Booking created. Guest emailed." : "Booking created");
    await onCreated(created);
  };

  return (
    <Sheet title="New booking" onClose={onClose} onSubmit={save} footer={<button className="btn primary">Create booking</button>}>
      <div className="fields two">
        <Field label="Property">{(id) => (
          <select id={id} value={f.businessId} onChange={(e) => set({ businessId: e.target.value, roomTypeId: "", assignedRoomId: "" })}>
            <option value="">None</option>{businesses.items.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>)}</Field>
        <Field label="Room type">{(id) => (
          <select id={id} value={f.roomTypeId} onChange={(e) => set({ roomTypeId: e.target.value, assignedRoomId: "" })}>
            <option value="">None</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>)}</Field>
        {type && (
          <Field label="Room" full>{(id) => (
            <select id={id} value={f.assignedRoomId} onChange={(e) => set({ assignedRoomId: e.target.value })}>
              <option value="">First free room</option>{roomChoices.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}</option>)}
            </select>)}</Field>
        )}
        <div className="pair full">
          <Field label="Check-in">{(id) => <input id={id} type="date" required value={f.checkIn} onChange={(e) => set({ checkIn: e.target.value, ...(e.target.value && f.checkOut <= e.target.value ? { checkOut: nextDay(e.target.value) } : {}) })} />}</Field>
          <Field label="Check-out">{(id) => <input id={id} type="date" required min={f.checkIn ? nextDay(f.checkIn) : undefined} value={f.checkOut} onChange={(e) => set({ checkOut: e.target.value })} />}</Field>
          <Field label="Guests">{(id) => <input id={id} type="number" inputMode="numeric" min={1} required value={f.numGuests} onChange={(e) => set({ numGuests: e.target.value })} />}</Field>
          <Field label="Rooms">{(id) => <input id={id} type="number" inputMode="numeric" min={1} required value={f.numRooms} onChange={(e) => set({ numRooms: e.target.value })} />}</Field>
        </div>
        <h3 className="fieldset-title full">Guest</h3>
        <Field label="Name">{(id) => <input id={id} required maxLength={100} autoComplete="off" value={f.guestName} onChange={(e) => set({ guestName: e.target.value })} />}</Field>
        <Field label="Email">{(id) => <input id={id} type="email" required autoComplete="off" value={f.guestEmail} onChange={(e) => set({ guestEmail: e.target.value })} />}</Field>
        <Field label="Phone" optional>{(id) => <input id={id} type="tel" maxLength={30} autoComplete="off" value={f.guestPhone} onChange={(e) => set({ guestPhone: e.target.value })} />}</Field>
        <Field label="Country" optional>{(id) => <input id={id} maxLength={100} autoComplete="off" value={f.guestCountry} onChange={(e) => set({ guestCountry: e.target.value })} />}</Field>
        <Field label="Requests" optional full>{(id) => <textarea id={id} rows={2} value={f.specialRequests} onChange={(e) => set({ specialRequests: e.target.value })} />}</Field>
        <h3 className="fieldset-title full">Payment</h3>
        <Field label="Total" full>{(id) => <div className="affix"><span>$</span><input id={id} type="number" inputMode="decimal" min={0} step="0.01" required value={f.totalAmount} onChange={(e) => set({ totalAmount: e.target.value })} /></div>}</Field>
        {price !== null && Number(f.totalAmount) !== price && (
          <button type="button" className="btn full" onClick={() => set({ totalAmount: String(price) })}>Use room price: {fmtMoney(price)}</button>
        )}
        <Switch label="Email a confirmation to the guest" checked={f.sendCustomerEmail} onChange={(v) => set({ sendCustomerEmail: v })} />
      </div>
    </Sheet>
  );
}

function exportCsv(rows: Booking[]) {
  const columns: [string, (b: Booking) => string | number | null | undefined][] = [
    ["Reference", (b) => b.referenceId], ["Guest", (b) => b.guestName], ["Email", (b) => b.guestEmail], ["Phone", (b) => b.guestPhone],
    ["Country", (b) => b.guestCountry], ["Property", (b) => b.business?.name], ["Room type", (b) => b.roomType?.name], ["Room", (b) => b.assignedRoom?.roomNumber],
    ["Check-in", (b) => b.checkIn], ["Check-out", (b) => b.checkOut], ["Guests", (b) => b.numGuests], ["Total USD", (b) => b.totalAmount],
    ["Status", (b) => b.status], ["Source", (b) => (isManual(b) ? "admin" : "website")], ["Booked", (b) => b.createdAt],
  ];
  const cell = (value: unknown) => {
    const text = String(value ?? "");
    // A leading = + - @ would run as a formula in Excel.
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  };
  const csv = [columns.map(([name]) => cell(name)), ...rows.map((b) => columns.map(([, get]) => cell(get(b))))].map((r) => r.join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `bookings-${todayInMaldives()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
