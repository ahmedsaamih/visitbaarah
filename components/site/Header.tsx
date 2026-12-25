"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/admin/icons";
import { LINKS } from "./links";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`top ${open ? "open" : ""}`}>
      <div className="wrap">
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <Image src="/images/emblem.webp" alt="" width={50} height={49} priority />Visit Baarah
        </Link>
        <button className="burger" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
          <Icon name={open ? "close" : "menu"} size={20} />{open ? "Close" : "Menu"}
        </button>
        <nav id="site-nav" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined} onClick={() => setOpen(false)}>{l.label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
