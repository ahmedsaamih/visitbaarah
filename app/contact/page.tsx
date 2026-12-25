import type { Metadata } from "next";
import MessageForm from "@/components/site/MessageForm";
import SiteShell from "@/components/site/SiteShell";

export const metadata: Metadata = {
  title: "Contact | Visit Baarah",
  description: "Ask about rooms, transfers, diving or Eid dates on HA. Baarah, Maldives.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <SiteShell askInFooter={false}>
      <div className="wrap page-body">
        <header className="page-top"><h1>Ask us anything</h1><p className="lead muted">Rooms, boats, diving, Eid dates. We read every message.</p></header>
        <div className="box slim"><MessageForm /></div>
      </div>
    </SiteShell>
  );
}
