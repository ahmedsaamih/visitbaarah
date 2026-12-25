"use client";

import { useEffect } from "react";

// Stands alone: if the database is down, the normal header and footer can't load either.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error("[Error page]", error), [error]);
  return (
    <div className="site">
      <main className="wrap">
        <header className="page-top">
          <h1>This page didn&apos;t load</h1>
          <p className="lead muted">The problem is on our side. Try again in a moment.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload recovers from more errors */}
          <div className="btns" style={{ marginTop: 28 }}><button className="btn" onClick={reset}>Try again</button><a href="/" className="btn line">Go to the homepage</a></div>
        </header>
      </main>
    </div>
  );
}
