import Link from "next/link";
import { getSiteSettings } from "@/lib/site";
import Header from "./Header";
import { LINKS } from "./links";

/** Header, main area and footer around every public page. */
export default async function SiteShell({ children, askInFooter = true, toTop = false }: { children: React.ReactNode; askInFooter?: boolean; toTop?: boolean }) {
  const { social } = await getSiteSettings();
  return (
    <div className="site">
      <a href="#main" className="skip">Skip to content</a>
      <Header />
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="wrap">
          <div className="cols">
            <div>
              <h2>{askInFooter ? "Planning a trip? Ask us anything." : "HA. Baarah, Maldives"}</h2>
              <div className="btns">
                {askInFooter && <Link href="/contact" className="btn">Send a message</Link>}
                {toTop && <a href="#sky" className="btn" data-top>Back to top</a>}
              </div>
            </div>
            <nav aria-label="Footer">
              <ul>
                {LINKS.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
                <li><Link href="/booking">Find my booking</Link></li>
                {social.map((s) => <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}
              </ul>
            </nav>
          </div>
          <div className="fine">
            <span>&copy; {new Date().getFullYear()} Visit Baarah</span>
            <span>Built by Ahmed Saamih, <a href="mailto:ahmed.saamih@icloud.com">ahmed.saamih@icloud.com</a>, <a href="tel:+9609124400">+960 912 4400</a></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
