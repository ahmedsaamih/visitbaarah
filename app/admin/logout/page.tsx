"use client";

import { useEffect } from "react";

export default function LogoutPage() {
  useEffect(() => {
    void fetch("/api/admin/logout", { method: "POST" }).finally(() => window.location.replace("/admin/login"));
  }, []);
  return <div className="login"><p className="muted" role="status">Logging out</p></div>;
}
