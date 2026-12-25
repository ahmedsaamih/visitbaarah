import Link from "next/link";
import SiteShell from "@/components/site/SiteShell";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="wrap page-body">
        <header className="page-top">
          <h1>We can&apos;t find that page</h1>
          <p className="lead muted">The link may be old or mistyped.</p>
          <div className="btns" style={{ marginTop: 28 }}><Link href="/" className="btn">Go to the homepage</Link><Link href="/businesses" className="btn line">See places to stay</Link></div>
        </header>
      </div>
    </SiteShell>
  );
}
