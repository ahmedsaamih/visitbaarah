"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, fmtDay, messageOf, nightsBetween, toDay, todayInMaldives } from "@/components/admin/client";
import Icon from "@/components/admin/icons";
import { Chips, Empty, ListState, PageHead, Segmented, useFeedback, useList } from "@/components/admin/ui";
import type { Room } from "@/components/admin/types";

type YearData = {
  rooms: { id: number; roomNumber: string; roomTypeName: string }[];
  bookings: { id: number; roomId: number; guestName: string; referenceId: string; checkIn: string; checkOut: string; status: string }[];
  manualBlocks: { id: number; roomId: number; date: string; reason: string | null }[];
};
const EMPTY: YearData = { rooms: [], bookings: [], manualBlocks: [] };
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

export default function AdminCalendar() {
  const { toast } = useFeedback();
  const today = todayInMaldives();
  const rooms = useList<Room>("/api/admin/rooms");
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [view, setView] = useState<"all" | "room">("all");
  const [property, setProperty] = useState("all");
  const [pickedRoom, setRoom] = useState<number | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState<{ year: number; data: YearData } | null>(null);

  const { y: year, m } = month;
  const load = useCallback(async () => {
    try {
      const data = await api<YearData>(`/api/admin/availability?view=all-rooms&year=${year}`);
      setLoaded({ year, data });
    } catch (err) {
      toast(messageOf(err), true);
    }
  }, [year, toast]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after the request
  useEffect(() => { void load(); }, [load]);

  const data = loaded?.year === year ? loaded.data : EMPTY;
  const properties = [...new Map(rooms.items.filter((r) => r.business).map((r) => [String(r.business!.id), r.business!.name]))];
  const visible = rooms.items.filter((r) => property === "all" || String(r.businessId) === property);
  const room = visible.find((r) => r.id === pickedRoom) ?? visible[0];
  const days = Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, i) => toDay(new Date(year, m, i + 1)));

  const move = (step: number) => {
    const next = new Date(year, m + step, 1);
    setMonth({ y: next.getFullYear(), m: next.getMonth() });
    setSelected([]);
  };
  const openRoom = (id: number) => { setRoom(id); setView("room"); setSelected([]); };
  const apply = async (isBlocked: boolean) => {
    setSaving(true);
    try {
      await api("/api/admin/availability", "POST", { roomId: room.id, dates: selected, isBlocked, reason: isBlocked ? "Blocked by admin" : null });
      const n = selected.length;
      toast(`${n} ${n === 1 ? "night" : "nights"} ${isBlocked ? "blocked" : "opened"}`);
      setSelected([]);
      await load();
    } catch (err) {
      toast(messageOf(err), true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead title="Calendar" />
      <ListState loading={rooms.loading} error={rooms.error} reload={rooms.reload} isEmpty={rooms.items.length === 0}
        empty={<Empty icon="calendar" title="No rooms yet"><Link className="btn" href="/admin/rooms">Add rooms</Link></Empty>}>
        {properties.length > 1 && <Chips label="Property" value={property} onChange={(p) => { setProperty(p); setSelected([]); }} options={[{ key: "all", label: "All" }, ...properties.map(([key, label]) => ({ key, label }))]} />}
        <div className="toolbar">
          <div className="grow"><Segmented label="View" value={view} onChange={(v) => { setView(v); setSelected([]); }} options={[{ key: "all", label: "All rooms" }, { key: "room", label: "One room" }]} /></div>
        </div>
        {view === "room" && room && (
          <div className="toolbar">
            <select aria-label="Room" value={room.id} onChange={(e) => openRoom(Number(e.target.value))}>
              {visible.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}{r.roomType ? `, ${r.roomType.name}` : ""}{property === "all" && r.business ? ` (${r.business.name})` : ""}</option>)}
            </select>
          </div>
        )}
        <div className="month-nav">
          <button className="icon-btn line" aria-label="Previous month" onClick={() => move(-1)}><Icon name="left" /></button>
          <strong aria-live="polite">{monthName.format(new Date(year, m, 1))}</strong>
          <button className="icon-btn line" aria-label="Next month" onClick={() => move(1)}><Icon name="right" /></button>
        </div>
        {view === "all"
          ? <Timeline rooms={visible} days={days} data={data} today={today} onRoom={openRoom} />
          : room && <MonthGrid days={days} today={today} selected={selected}
              blocked={new Set(data.manualBlocks.filter((b) => b.roomId === room.id).map((b) => b.date))}
              bookings={data.bookings.filter((b) => b.roomId === room.id)}
              onToggle={(day) => setSelected((s) => (s.includes(day) ? s.filter((d) => d !== day) : [...s, day]))} />}
        <div className="legend">
          <span><i />Free</span><span><i className="booked" />Booked</span><span><i className="blocked" />Blocked</span>
        </div>
        {view === "room" && selected.length > 0 && (
          <div className="sel-bar">
            <span>{selected.length} {selected.length === 1 ? "night" : "nights"}</span>
            <button className="btn" disabled={saving} onClick={() => apply(false)}>Open</button>
            <button className="btn" disabled={saving} onClick={() => apply(true)}>Block</button>
            <button className="icon-btn" aria-label="Clear selection" onClick={() => setSelected([])}><Icon name="close" size={20} /></button>
          </div>
        )}
      </ListState>
    </>
  );
}

function MonthGrid({ days, today, selected, blocked, bookings, onToggle }: {
  days: string[]; today: string; selected: string[]; blocked: Set<string>; bookings: YearData["bookings"]; onToggle: (day: string) => void;
}) {
  const lead = (new Date(`${days[0]}T12:00:00`).getDay() + 7) % 7;
  return (
    <div className="cal">
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="dow">{d}</div>)}
      {days.map((day, i) => {
        const booking = bookings.find((b) => day >= b.checkIn && day < b.checkOut);
        const style = i === 0 ? { gridColumnStart: lead + 1 } : undefined;
        const tone = `${day < today ? "past" : ""} ${day === today ? "today" : ""}`;
        const number = <span className="d num">{Number(day.slice(8))}</span>;
        if (booking) {
          return <Link key={day} style={style} className={`day booked ${tone}`} href={`/admin/bookings?id=${booking.id}`} aria-label={`${fmtDay(day)}, booked by ${booking.guestName}`}>{number}<small>{booking.guestName}</small></Link>;
        }
        const isBlocked = blocked.has(day);
        const isSelected = selected.includes(day);
        return (
          <button key={day} style={style} className={`day ${isBlocked ? "blocked" : ""} ${isSelected ? "sel" : ""} ${tone}`} aria-pressed={isSelected}
            aria-label={`${fmtDay(day)}, ${isBlocked ? "blocked" : "free"}`} onClick={() => onToggle(day)}>
            {number}{isBlocked && <small>Blocked</small>}
          </button>
        );
      })}
    </div>
  );
}

function Timeline({ rooms, days, data, today, onRoom }: { rooms: Room[]; days: string[]; data: YearData; today: string; onRoom: (id: number) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const first = days[0];
  const last = days[days.length - 1];
  useEffect(() => {
    const cell = scroller.current?.querySelector<HTMLElement>(".head .today");
    if (scroller.current) scroller.current.scrollLeft = cell ? cell.offsetLeft - 130 : 0;
  }, [first]);
  return (
    <div className="panel timeline" ref={scroller} style={{ "--days": days.length } as React.CSSProperties}>
      <div className="tl-row head">
        <div className="name">Room</div>
        {days.map((day, i) => <div key={day} className={`tl-cell num ${day === today ? "today" : ""}`} style={{ gridColumn: i + 2 }}>{i + 1}</div>)}
      </div>
      {rooms.map((room) => {
        const blocked = new Set(data.manualBlocks.filter((b) => b.roomId === room.id).map((b) => b.date));
        return (
          <div key={room.id} className="tl-row">
            <button className="name" style={{ border: 0, borderRight: "1px solid var(--line)", textAlign: "left", cursor: "pointer" }} onClick={() => onRoom(room.id)} aria-label={`Open room ${room.roomNumber}`}>
              {room.roomNumber}<small>{room.roomType?.name}</small>
            </button>
            {days.map((day, i) => <div key={day} className={`tl-cell ${blocked.has(day) ? "blocked" : ""} ${day === today ? "today" : ""}`} style={{ gridColumn: i + 2 }} />)}
            {data.bookings.filter((b) => b.roomId === room.id && b.checkIn <= last && b.checkOut > first).map((b) => {
              const start = Math.max(0, nightsBetween(first, b.checkIn));
              const end = Math.min(days.length, nightsBetween(first, b.checkOut));
              return <Link key={b.id} className="tl-bar" style={{ gridColumn: `${start + 2} / ${end + 2}` }} href={`/admin/bookings?id=${b.id}`}>{b.guestName}</Link>;
            })}
          </div>
        );
      })}
    </div>
  );
}
