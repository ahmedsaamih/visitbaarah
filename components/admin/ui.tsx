"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Icon, { type IconName } from "./icons";
import { api, messageOf } from "./client";

/* ── Loading a list ───────────────────────────────── */

export function useList<T>(url: string) {
  const [state, setState] = useState<{ items: T[]; loading: boolean; error: string }>({ items: [], loading: true, error: "" });
  const reload = useCallback(async () => {
    try {
      const items = await api<T[]>(url);
      setState({ items, loading: false, error: "" });
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error: messageOf(error) }));
    }
  }, [url]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { ...state, reload };
}

/** Shows loading, error or empty states, and the list once there is one. */
export function ListState({ loading, error, reload, empty, isEmpty, children }: {
  loading: boolean; error: string; reload: () => void; empty: ReactNode; isEmpty: boolean; children: ReactNode;
}) {
  if (loading) {
    return <div className="list" role="status" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" />)}</div>;
  }
  if (error) {
    return <div className="empty" role="alert"><strong>Couldn&apos;t load this</strong><p className="muted">{error}</p><button className="btn" onClick={reload}>Try again</button></div>;
  }
  return <>{isEmpty ? empty : children}</>;
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return <div className="empty"><Icon name={icon} size={30} /><strong>{title}</strong>{children}</div>;
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="page-head"><h1>{title}</h1>{children && <div className="actions">{children}</div>}</header>;
}

export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button className="btn primary" onClick={onClick}><Icon name="plus" size={20} />{children}</button>;
}

export function Chips<K extends string>({ options, value, onChange, label }: {
  options: { key: K; label: string; count?: number }[]; value: K; onChange: (key: K) => void; label: string;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} className={`chip ${o.key === value ? "on" : ""}`} aria-pressed={o.key === value} onClick={() => onChange(o.key)}>
          {o.label}{o.count !== undefined && <span className="n num">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<K extends string>({ options, value, onChange, label }: {
  options: { key: K; label: string }[]; value: K; onChange: (key: K) => void; label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.key} className={o.key === value ? "on" : ""} aria-pressed={o.key === value} onClick={() => onChange(o.key)}>{o.label}</button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search">
      <Icon name="search" size={20} />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

/* ── Status tags ──────────────────────────────────── */

const STATUS: Record<string, [string, string]> = {
  pending: ["To confirm", "amber"],
  confirmed: ["Confirmed", "green"],
  checked_in: ["Staying", "blue"],
  checked_out: ["Checked out", ""],
  rejected: ["Declined", "red"],
  cancelled: ["Cancelled", "red"],
  approved: ["Cancelled", "red"],
  available: ["Available", "green"],
  occupied: ["Occupied", "blue"],
  maintenance: ["Maintenance", "amber"],
  new: ["New", "amber"],
  replied: ["Replied", "green"],
  closed: ["Closed", ""],
};
export function StatusTag({ status, label }: { status: string; label?: string }) {
  const [text, tone] = STATUS[status] ?? [status, ""];
  return <span className={`tag ${tone}`}>{label ?? text}</span>;
}

/* ── Form fields ──────────────────────────────────── */

export function Field({ label, optional, hint, full, children }: {
  label: string; optional?: boolean; hint?: ReactNode; full?: boolean; children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`field ${full ? "full" : ""}`}>
      <label htmlFor={id}>{label}{optional && <span className="opt"> (optional)</span>}</label>
      {children(id)}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Switch({ label, note, checked, onChange, full = true }: {
  label: string; note?: string; checked: boolean; onChange: (v: boolean) => void; full?: boolean;
}) {
  return (
    <label className={`switch ${full ? "full" : ""}`}>
      <span>{label}{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function PasswordInput({ id, value, onChange, autoComplete, autoFocus, minLength }: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean; minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="with-eye">
      <input id={id} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} autoFocus={autoFocus} minLength={minLength} required />
      <button type="button" className="icon-btn" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>
        <Icon name={shown ? "eyeOff" : "eye"} />
      </button>
    </div>
  );
}

/* ── Sheets, confirmations and toasts ─────────────── */

type ConfirmOptions = { title: string; body?: ReactNode; action: string; danger?: boolean; input?: { label: string; required?: boolean } };
type Feedback = {
  toast: (message: string, bad?: boolean) => void;
  /** Resolves to null when dismissed, otherwise to the typed text ("" without an input). */
  confirm: (options: ConfirmOptions) => Promise<string | null>;
};
const FeedbackContext = createContext<Feedback | null>(null);
export function useFeedback() {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error("useFeedback needs FeedbackProvider");
  return value;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string; bad?: boolean }[]>([]);
  const [asking, setAsking] = useState<(ConfirmOptions & { resolve: (v: string | null) => void }) | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  const toast = useCallback((message: string, bad?: boolean) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-1), { id, message, bad }]);
    // Re-open the popover so it sits above any sheet that opened since.
    const el = layer.current;
    if (el?.showPopover) {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    }
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 7000 : 3500);
  }, []);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<string | null>((resolve) => setAsking({ ...options, resolve })), []);
  const [feedback] = useState(() => ({ toast, confirm }));
  const answer = (value: string | null) => { asking?.resolve(value); setAsking(null); };

  return (
    <FeedbackContext.Provider value={feedback}>
      {children}
      {asking && <ConfirmDialog options={asking} onAnswer={answer} />}
      <div ref={layer} className="toasts" popover="manual" role="status">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.bad ? "bad" : ""}`}>{t.message}</div>)}
      </div>
    </FeedbackContext.Provider>
  );
}

function useModal(onCancel: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      // Browsers focus the first button (Close); start on the sheet itself unless a field asked for focus.
      if (document.activeElement?.getAttribute("aria-label") === "Close") dialog.focus();
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog?.close();
      if (!document.querySelector("dialog[open]")) document.documentElement.style.overflow = "";
    };
  }, []);
  return {
    ref,
    onCancel: (e: React.SyntheticEvent) => {
      if (e.target !== e.currentTarget) return; // file pickers also fire "cancel"
      e.preventDefault();
      onCancel();
    },
    onMouseDown: (e: React.MouseEvent) => { if (e.target === e.currentTarget) onCancel(); },
  };
}

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (v: string | null) => void }) {
  const [text, setText] = useState("");
  const modal = useModal(() => onAnswer(null));
  const titleId = useId();
  const submit = (e: FormEvent) => { e.preventDefault(); e.stopPropagation(); onAnswer(text.trim()); };
  return (
    <dialog {...modal} className="sheet confirm" aria-labelledby={titleId}>
      <form onSubmit={submit}>
        <div className="sheet-body">
          <h2 id={titleId}>{options.title}</h2>
          {options.body && <div className="muted">{options.body}</div>}
          {options.input && (
            <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={options.input.label} aria-label={options.input.label} autoFocus />
          )}
        </div>
        <div className="sheet-foot">
          <button type="button" className="btn" onClick={() => onAnswer(null)}>Go back</button>
          <button className={`btn ${options.danger ? "danger-solid" : "primary"}`} disabled={options.input?.required && !text.trim()}>{options.action}</button>
        </div>
      </form>
    </dialog>
  );
}

/**
 * The one modal used across the admin. With onSubmit it is a form that warns
 * before throwing away changes.
 */
export function Sheet({ title, onClose, onSubmit, footer, children }: {
  title: string; onClose: () => void; onSubmit?: () => Promise<void> | void; footer?: ReactNode; children: ReactNode;
}) {
  const { confirm, toast } = useFeedback();
  const dirty = useRef(false);
  const [busy, setBusy] = useState(false);
  const titleId = useId();

  const requestClose = async () => {
    if (busy) return;
    if (dirty.current && (await confirm({ title: "Discard your changes?", action: "Discard", danger: true })) === null) return;
    onClose();
  };
  const modal = useModal(() => void requestClose());

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !onSubmit) return;
    setBusy(true);
    try {
      await onSubmit();
      dirty.current = false;
    } catch (error) {
      toast(messageOf(error), true);
    } finally {
      setBusy(false);
    }
  };

  const inner = (
    <>
      <div className="sheet-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={() => void requestClose()}><Icon name="close" /></button>
      </div>
      <div className="sheet-body">{children}</div>
      {footer && <div className="sheet-foot">{footer}</div>}
    </>
  );
  return (
    <dialog {...modal} tabIndex={-1} className="sheet" aria-labelledby={titleId}>
      {onSubmit
        ? <form onSubmit={submit} onChange={() => { dirty.current = true; }} inert={busy} aria-busy={busy}>{inner}</form>
        : <div className="sheet-wrap">{inner}</div>}
    </dialog>
  );
}

/** Save button plus, when editing, a quiet delete button. */
export function FormFooter({ onDelete, saveLabel = "Save" }: { onDelete?: () => void; saveLabel?: string }) {
  return (
    <>
      {onDelete && <button type="button" className="btn danger" onClick={onDelete}><Icon name="trash" size={20} />Delete</button>}
      <button className="btn primary">{saveLabel}</button>
    </>
  );
}

export function ContactButtons({ phone, email, whatsapp }: { phone?: string | null; email?: string | null; whatsapp?: string }) {
  if (!phone && !email) return null;
  return (
    <div className="contact">
      {phone && <a className="btn" href={`tel:${phone}`}><Icon name="phone" size={19} />Call</a>}
      {phone && whatsapp && <a className="btn" href={whatsapp} target="_blank" rel="noreferrer"><Icon name="chat" size={19} />WhatsApp</a>}
      {email && <a className="btn" href={`mailto:${email}`}><Icon name="mail" size={19} />Email</a>}
    </div>
  );
}
