import type { Metadata } from "next";
import { Outfit, Sansita } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const body = Outfit({ subsets: ["latin", "latin-ext"], variable: "--font-body", display: "swap" });
const display = Sansita({ subsets: ["latin", "latin-ext"], weight: "700", variable: "--font-display", display: "swap" });

const title = "Visit Baarah | An island in the far north of the Maldives";
const description = "Mangrove lagoons, a reef with mantas and turtles, and an everyday Maldivian island. Find places to stay on HA. Baarah and how to get here.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: { title, description, siteName: "Visit Baarah", type: "website", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
