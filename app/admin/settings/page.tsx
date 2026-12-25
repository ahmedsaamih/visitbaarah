"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { api, messageOf } from "@/components/admin/client";
import { WidePhoto } from "@/components/admin/MediaManager";
import { Field, ListState, PageHead, PasswordInput, Sheet, Switch, useFeedback, useList } from "@/components/admin/ui";

type Setting = { key: string; value: string; group: string };
type Values = Record<string, string>;

const PHOTOS = [
  { key: "hero_image_url", label: "Top of the homepage" },
  { key: "about_image_url", label: "Our story" },
  { key: "dining_image_url", label: "Food section" },
];
const SOCIAL = [
  { key: "social_instagram_url", label: "Instagram" },
  { key: "social_facebook_url", label: "Facebook" },
  { key: "social_tiktok_url", label: "TikTok" },
];

export default function AdminSettings() {
  const { items, loading, error, reload } = useList<Setting>("/api/admin/settings");
  const saved: Values = Object.fromEntries(items.map((s) => [s.key, s.value]));
  return (
    <>
      <PageHead title="Settings" />
      <ListState loading={loading} error={error} reload={reload} isEmpty={false} empty={null}>
        <Photos saved={saved} reload={reload} />
        <Social saved={saved} reload={reload} />
        <Telegram saved={saved} reload={reload} />
        <Security saved={saved} reload={reload} />
      </ListState>
    </>
  );
}

type Part = { saved: Values; reload: () => Promise<void> };
const save = (values: Values, group: string) => api("/api/admin/settings", "POST", { values, group });

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="group"><div className="group-head"><h2>{title}</h2></div><div className="panel pad">{children}</div></section>;
}

/** Edits a group of values and saves them together; the button wakes up once something changed. */
function useGroup(saved: Values, defaults: Values, group: string, reload: () => Promise<void>) {
  const { toast } = useFeedback();
  const initial = Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, saved[k] ?? d]));
  const [edits, setEdits] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  const values = { ...initial, ...edits };
  const changed = Object.keys(values).some((k) => values[k] !== initial[k]);
  return {
    values, changed, busy,
    set: (key: string, value: string) => setEdits((e) => ({ ...e, [key]: value })),
    submit: async (e: FormEvent) => {
      e.preventDefault();
      setBusy(true);
      try {
        await save(values, group);
        await reload();
        setEdits({});
        toast("Saved");
      } catch (err) {
        toast(messageOf(err), true);
      } finally {
        setBusy(false);
      }
    },
  };
}

function Photos({ saved, reload }: Part) {
  const { toast } = useFeedback();
  const change = async (key: string, url: string) => {
    try {
      await save({ [key]: url }, "general");
      await reload();
      toast("Photo changed");
    } catch (err) {
      toast(messageOf(err), true);
    }
  };
  return (
    <Section title="Homepage photos">
      <div className="fields two three">
        {PHOTOS.map((p) => (
          <div key={p.key} className="field">
            <span className="label">{p.label}</span>
            <WidePhoto label={p.label} url={saved[p.key] || "/images/hero.png"} entityType="settings" onChange={(url) => void change(p.key, url)} />
          </div>
        ))}
      </div>
    </Section>
  );
}

function Social({ saved, reload }: Part) {
  const form = useGroup(saved, Object.fromEntries(SOCIAL.map((s) => [s.key, ""])), "social", reload);
  return (
    <Section title="Social links">
      <form className="fields" onSubmit={form.submit}>
        {SOCIAL.map((s) => <Field key={s.key} label={s.label} optional>{(id) => <input id={id} type="url" placeholder="https://" value={form.values[s.key]} onChange={(e) => form.set(s.key, e.target.value)} />}</Field>)}
        <button className="btn primary" disabled={!form.changed || form.busy}>Save links</button>
      </form>
    </Section>
  );
}

function Telegram({ saved, reload }: Part) {
  const { toast } = useFeedback();
  const form = useGroup(saved, { telegram_notifications_enabled: "false", telegram_chat_id: "", telegram_failure_alert_email: "" }, "notifications", reload);
  const [testing, setTesting] = useState(false);
  const on = form.values.telegram_notifications_enabled === "true";
  const test = async () => {
    setTesting(true);
    try {
      await api("/api/admin/notifications/telegram/test", "POST");
      toast("Test message sent");
    } catch (err) {
      const reason = messageOf(err);
      toast(reason.includes("TELEGRAM_BOT_TOKEN") ? "Telegram isn't connected: the bot token is missing in Vercel." : reason, true);
    } finally {
      setTesting(false);
    }
  };
  return (
    <Section title="Telegram alerts">
      <form className="fields" onSubmit={form.submit}>
        <Switch label="Send alerts for bookings and inquiries" checked={on} onChange={(v) => form.set("telegram_notifications_enabled", String(v))} />
        {on && (
          <>
            <Field label="Chat ID" hint="The number of the chat or group, not the bot's name.">{(id) => <input id={id} required pattern="-?[0-9]+" placeholder="-1001234567890" value={form.values.telegram_chat_id} onChange={(e) => form.set("telegram_chat_id", e.target.value)} />}</Field>
            <Field label="Email me if Telegram fails" optional>{(id) => <input id={id} type="email" value={form.values.telegram_failure_alert_email} onChange={(e) => form.set("telegram_failure_alert_email", e.target.value)} />}</Field>
          </>
        )}
        <div className="contact">
          <button type="button" className="btn" disabled={testing || form.changed || !on} onClick={test}>Send a test</button>
          <button className="btn primary" disabled={!form.changed || form.busy}>Save alerts</button>
        </div>
      </form>
    </Section>
  );
}

function Security({ saved, reload }: Part) {
  const [open, setOpen] = useState<"password" | "email" | null>(null);
  return (
    <Section title="Login">
      <dl className="facts">
        <div style={{ alignItems: "center" }}><dt>Password</dt><dd><button className="btn" onClick={() => setOpen("password")}>Change</button></dd></div>
        <div style={{ alignItems: "center", borderBottom: 0 }}>
          <dt>Recovery email<br /><span className="small" style={{ overflowWrap: "anywhere" }}>{saved.admin_recovery_email || "Not set"}</span></dt>
          <dd><button className="btn" onClick={() => setOpen("email")}>{saved.admin_recovery_email ? "Change" : "Add"}</button></dd>
        </div>
      </dl>
      {open === "password" && <PasswordSheet onClose={() => setOpen(null)} />}
      {open === "email" && <EmailSheet onClose={() => setOpen(null)} onDone={async () => { setOpen(null); await reload(); }} />}
    </Section>
  );
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const { toast } = useFeedback();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const submit = async () => {
    await api("/api/admin/auth/change-password", "POST", { currentPassword: current, newPassword: next });
    toast("Password changed");
    onClose();
  };
  return (
    <Sheet title="Change password" onClose={onClose} onSubmit={submit} footer={<button className="btn primary">Change password</button>}>
      <div className="fields">
        <Field label="Current password">{(id) => <PasswordInput id={id} value={current} onChange={setCurrent} autoComplete="current-password" />}</Field>
        <Field label="New password" hint="At least 10 characters.">{(id) => <PasswordInput id={id} value={next} onChange={setNext} autoComplete="new-password" minLength={10} />}</Field>
      </div>
    </Sheet>
  );
}

function EmailSheet({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const { toast } = useFeedback();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const submit = async () => {
    if (!sent) {
      await api("/api/admin/auth/otp", "POST", { email, type: "email_change" });
      setSent(true);
      return;
    }
    await api("/api/admin/auth/change-email", "POST", { email, code });
    toast("Recovery email saved");
    await onDone();
  };
  return (
    <Sheet title="Recovery email" onClose={onClose} onSubmit={submit} footer={<button className="btn primary">{sent ? "Confirm code" : "Send code"}</button>}>
      <div className="fields">
        <Field label="New email">{(id) => <input id={id} type="email" required autoComplete="email" disabled={sent} value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        {sent && <Field label="Code" hint={`Sent to ${email}. It works for 15 minutes.`}>{(id) => <input id={id} required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value)} />}</Field>}
        {sent && <button type="button" className="btn" onClick={() => { setSent(false); setCode(""); }}>Use a different email</button>}
      </div>
    </Sheet>
  );
}
