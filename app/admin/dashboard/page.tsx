import Link from "next/link";
import { and, asc, gt, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { bookings } from "@/db/schema";
import { getPendingCounts } from "@/lib/admin-summary";
import { fmtStay, todayInMaldives } from "@/components/admin/client";
import Icon, { type IconName } from "@/components/admin/icons";
import { StatusTag } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const today = todayInMaldives();
  const [counts, current, upcoming] = await Promise.all([
    getPendingCounts(),
    db.query.bookings.findMany({
      columns: { checkIn: true, checkOut: true, status: true },
      where: and(inArray(bookings.status, ["confirmed", "checked_in"]), lte(bookings.checkIn, today), gte(bookings.checkOut, today)),
    }),
    db.query.bookings.findMany({
      where: and(inArray(bookings.status, ["pending", "confirmed", "checked_in"]), gt(bookings.checkOut, today)),
      orderBy: [asc(bookings.checkIn)],
      limit: 6,
      with: { roomType: true, business: true, assignedRoom: true },
    }),
  ]);

  const stats = [
    { label: "Arriving", value: current.filter((b) => b.checkIn === today && b.status === "confirmed").length, href: "/admin/bookings?status=confirmed" },
    { label: "Staying", value: current.filter((b) => b.status === "checked_in").length, href: "/admin/bookings?status=checked_in" },
    { label: "Leaving", value: current.filter((b) => b.checkOut === today && b.status === "checked_in").length, href: "/admin/bookings?status=checked_in" },
  ];
  const todo = ([
    { n: counts.bookings, one: "booking to confirm", many: "bookings to confirm", href: "/admin/bookings?status=pending", icon: "book" },
    { n: counts.cancellations, one: "cancellation request", many: "cancellation requests", href: "/admin/cancellations", icon: "cancel" },
    { n: counts.inquiries, one: "new inquiry", many: "new inquiries", href: "/admin/inquiries", icon: "chat" },
    { n: counts.reviews, one: "review to approve", many: "reviews to approve", href: "/admin/testimonials", icon: "star" },
  ] satisfies { n: number; one: string; many: string; href: string; icon: IconName }[]).filter((t) => t.n > 0);
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Indian/Maldives" }).format(new Date());

  return (
    <>
      <header className="page-head"><h1>{date}</h1></header>
      <div className="dash split">
        <section className="guests full" aria-label="Guests today">
          {stats.map((s) => <Link key={s.label} href={s.href}><strong className="num">{s.value}</strong><span>{s.label}</span></Link>)}
        </section>

        <section className="group">
          <div className="group-head"><h2>Waiting for you</h2></div>
          {todo.length > 0 ? (
            <ul className="list">
              {todo.map((t) => (
                <li key={t.href}>
                  <Link className="row" href={t.href}>
                    <Icon name={t.icon} />
                    <span className="body"><span className="title">{t.n} {t.n === 1 ? t.one : t.many}</span></span>
                    <Icon name="right" size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <div className="empty"><strong>All caught up</strong></div>}
        </section>

        <section className="group">
          <div className="group-head"><h2>Next stays</h2><Link href="/admin/availability">Calendar</Link></div>
          {upcoming.length > 0 ? (
            <ul className="list">
              {upcoming.map((b) => (
                <li key={b.id}>
                  <Link className="row" href={`/admin/bookings?id=${b.id}`}>
                    <span className="body">
                      <span className="title">{b.guestName}</span>
                      <span className="meta">{fmtStay(b.checkIn, b.checkOut)}</span>
                      <span className="meta">{[b.business?.name, b.assignedRoom ? `Room ${b.assignedRoom.roomNumber}` : b.roomType?.name].filter(Boolean).join(", ")}</span>
                    </span>
                    <span className="end"><StatusTag status={b.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <div className="empty"><strong>No stays coming up</strong></div>}
        </section>

        <section className="group full">
          <div className="group-head"><h2>Shortcuts</h2></div>
          <div className="shortcuts">
            <Link className="btn" href="/admin/bookings?new=1"><Icon name="plus" size={20} />New booking</Link>
            <Link className="btn" href="/admin/availability"><Icon name="calendar" size={20} />Block dates</Link>
            <Link className="btn" href="/admin/gallery"><Icon name="photo" size={20} />Add photos</Link>
            <Link className="btn" href="/admin/menu"><Icon name="food" size={20} />Food menu</Link>
          </div>
        </section>
      </div>
    </>
  );
}
