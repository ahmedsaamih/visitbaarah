"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/components/admin/client";
import { Field, PasswordInput } from "@/components/admin/ui";

type View = "login" | "forgot" | "reset";

export default function LoginPage() {
  const [view, setView] = useState<View>("login");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const go = (next: View, note = "") => { setView(next); setError(""); setMessage(note); };
  const run = (work: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
      return;
    }
    setBusy(false);
  };

  const login = run(async () => {
    await api("/api/admin/login", "POST", { password });
    window.location.assign("/admin/dashboard");
    await new Promise(() => {}); // keep the button busy until the page changes
  });
  const sendCode = run(async () => {
    await api("/api/admin/auth/otp", "POST", { email, type: "forgot_password" });
    go("reset", "If that is the recovery email, a code is on its way.");
  });
  const reset = run(async () => {
    await api("/api/admin/auth/reset-password", "POST", { email, code, newPassword });
    setCode("");
    setNewPassword("");
    go("login", "Password changed. Log in with the new one.");
  });

  const notes = (
    <>
      {message && <div className="notice green" role="status">{message}</div>}
      {error && <div className="notice red" role="alert">{error}</div>}
    </>
  );
  return (
    <main className="login">
      <div>
        <header>
          <Image src="/images/admin-mark.png" alt="" width={92} height={92} priority />
          <h1>{view === "login" ? "Visit Baarah admin" : "Reset password"}</h1>
        </header>
        <div className="panel pad">
          {view === "login" && (
            <form className="fields" onSubmit={login}>
              {notes}
              <Field label="Password">{(id) => <PasswordInput id={id} value={password} onChange={setPassword} autoComplete="current-password" autoFocus />}</Field>
              <button className="btn primary" disabled={busy}>{busy ? "Logging in" : "Log in"}</button>
              <button type="button" className="btn plain" onClick={() => go("forgot")}>Forgot password?</button>
            </form>
          )}
          {view === "forgot" && (
            <form className="fields" onSubmit={sendCode}>
              {notes}
              <Field label="Recovery email">{(id) => <input id={id} type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
              <button className="btn primary" disabled={busy}>{busy ? "Sending" : "Send code"}</button>
              <button type="button" className="btn plain" onClick={() => go("login")}>Back to login</button>
            </form>
          )}
          {view === "reset" && (
            <form className="fields" onSubmit={reset}>
              {notes}
              <Field label="Code">{(id) => <input id={id} required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />}</Field>
              <Field label="New password" hint="At least 10 characters.">{(id) => <PasswordInput id={id} value={newPassword} onChange={setNewPassword} autoComplete="new-password" minLength={10} />}</Field>
              <button className="btn primary" disabled={busy}>{busy ? "Saving" : "Change password"}</button>
              <button type="button" className="btn plain" onClick={() => go("forgot")}>Send another code</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
