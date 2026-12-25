"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./icons";
import { api } from "./client";
import { NAV, TABS, type Counts, type NavItem } from "./nav";
import { FeedbackProvider, Sheet } from "./ui";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bare = pathname === "/admin/login" || pathname === "/admin/logout";
  return (
    <div className="adm">
      <FeedbackProvider>{bare ? children : <Frame pathname={pathname}>{children}</Frame>}</FeedbackProvider>
    </div>
  );
}

function Frame({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    const load = () => api<Counts>("/api/admin/summary").then(setCounts, () => {});
    void load();
    window.addEventListener("admin:changed", load);
    return () => window.removeEventListener("admin:changed", load);
  }, [pathname]);

  const countFor = (item: NavItem) => (item.count && counts?.[item.count]) || 0;
  const menuCount = NAV.flatMap((g) => g.items).filter((i) => !TABS.includes(i)).reduce((sum, i) => sum + countFor(i), 0);
  const inMenu = !TABS.some((t) => t.href === pathname);

  const nav = (
    <nav aria-label="Main">
      {NAV.map((group) => (
        <div key={group.title} className="nav-group">
          <h3>{group.title}</h3>
          {group.items.map((item) => (
            <Link key={item.href} href={item.href} className={`nav-item ${pathname === item.href ? "on" : ""}`} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setMenuOpen(false)}>
              <Icon name={item.icon} size={21} />{item.label}<Count n={countFor(item)} />
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
  const logout = <Link href="/admin/logout" prefetch={false} className="nav-item"><Icon name="logout" size={21} />Log out</Link>;
  const brand = (
    <Link href="/admin/dashboard" className="adm-brand">
      <Image src="/images/admin-mark.png" alt="" width={42} height={42} priority /><span>Visit Baarah<small>Admin</small></span>
    </Link>
  );

  return (
    <>
      <aside className="adm-side">{brand}{nav}<footer>{logout}</footer></aside>
      <div className="adm-content">
        <div className="adm-top">
          {brand}
          <a className="icon-btn" href="/" target="_blank" rel="noreferrer" aria-label="Open the website"><Icon name="external" size={21} /></a>
        </div>
        <main className="adm-main">{children}</main>
      </div>
      <nav className="adm-tabs" aria-label="Shortcuts">
        {TABS.map((item) => (
          <Link key={item.href} href={item.href} className={pathname === item.href ? "on" : ""} aria-current={pathname === item.href ? "page" : undefined}>
            <Icon name={item.icon} />{item.label}<Count n={countFor(item)} />
          </Link>
        ))}
        <button className={inMenu ? "on" : ""} onClick={() => setMenuOpen(true)} aria-haspopup="dialog"><Icon name="menu" />Menu<Count n={menuCount} /></button>
      </nav>
      {menuOpen && <Sheet title="Menu" onClose={() => setMenuOpen(false)}>{nav}<div className="nav-group">{logout}</div></Sheet>}
    </>
  );
}

function Count({ n }: { n: number }) {
  return n > 0 ? <span className="count" aria-label={`${n} waiting`}>{n > 99 ? "99+" : n}</span> : null;
}
