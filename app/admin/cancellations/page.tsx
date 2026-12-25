"use client";

import { useState } from "react";
import { api, fmtMoney, fmtStay, fmtWhen, whatsappLink } from "@/components/admin/client";
import { Chips, ContactButtons, Empty, Field, ListState, PageHead, Segmented, Sheet, StatusTag, useFeedback, useList } from "@/components/admin/ui";
import type { Booking } from "@/components/admin/types";

type CancelRequest = {
  id: number; reason: string; status: "pending" | "approved" | "rejected"; adminResponse: string | null; createdAt: string;
  booking: Pick<Booking, "referenceId" | "guestName" | "guestEmail" | "guestPhone" | "checkIn" | "checkOut" | "totalAmount">;
};

export default function AdminCancellations() {
  const { items, loading, error, reload } = useList<CancelRequest>("/api/admin/cancellations");
  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [open, setOpen] = useState<CancelRequest | null>(null);
  const match = (r: CancelRequest, t: string) => (t === "pending") === (r.status === "pending");
  const shown = items.filter((r) => match(r, tab));

  return (
    <>
      <PageHead title="Cancellations" />
      <Chips label="Request status" value={tab} onChange={setTab} options={[
        { key: "pending", label: "To answer", count: items.filter((r) => match(r, "pending")).length },
        { key: "done", label: "Answered", count: items.filter((r) => match(r, "done")).length },
      ]} />
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0}
        empty={<Empty icon="cancel" title={tab === "pending" ? "No requests waiting" : "Nothing answered yet"} />}>
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id}>
              <button className="row" onClick={() => setOpen(r)}>
                <span className="body">
                  <span className="title">{r.booking.guestName}</span>
                  <span className="meta">{fmtStay(r.booking.checkIn, r.booking.checkOut)}</span>
                  <span className="meta clamp">{r.reason}</span>
                </span>
                <span className="end"><StatusTag status={r.status} label={r.status === "rejected" ? "Kept" : r.status === "pending" ? "To answer" : undefined} /></span>
              </button>
            </li>
          ))}
        </ul>
      </ListState>
      {open && <RequestSheet request={open} onClose={() => setOpen(null)} onDone={async () => { setOpen(null); await reload(); }} />}
    </>
  );
}

function RequestSheet({ request: r, onClose, onDone }: { request: CancelRequest; onClose: () => void; onDone: () => Promise<void> }) {
  const { toast } = useFeedback();
  const [decision, setDecision] = useState<"approved" | "rejected">("approved");
  const [message, setMessage] = useState("");
  const pending = r.status === "pending";
  const save = async () => {
    const result = await api<{ emailSent: boolean }>(`/api/admin/cancellations/${r.id}`, "PATCH", { status: decision, adminResponse: message.trim() });
    const done = decision === "approved" ? "Booking cancelled" : "Booking kept";
    toast(result.emailSent ? `${done}. Guest emailed.` : `${done}, but the email to the guest wasn't sent.`, !result.emailSent);
    await onDone();
  };
  return (
    <Sheet title={r.booking.guestName} onClose={onClose} onSubmit={pending ? save : undefined}
      footer={pending ? <button className={`btn ${decision === "approved" ? "danger-solid" : "primary"}`}>{decision === "approved" ? "Cancel the booking" : "Keep the booking"}</button> : undefined}>
      <div className="stack">
        <div className="quote">{r.reason}</div>
        <ContactButtons phone={r.booking.guestPhone} email={r.booking.guestEmail} whatsapp={r.booking.guestPhone ? whatsappLink(r.booking.guestPhone) : undefined} />
        <dl className="facts">
          <div><dt>Stay</dt><dd>{fmtStay(r.booking.checkIn, r.booking.checkOut)}</dd></div>
          <div><dt>Total</dt><dd>{fmtMoney(r.booking.totalAmount)}</dd></div>
          <div><dt>Reference</dt><dd>{r.booking.referenceId}</dd></div>
          <div><dt>Asked</dt><dd>{fmtWhen(r.createdAt)}</dd></div>
        </dl>
        {pending ? (
          <>
            <Segmented label="Decision" value={decision} onChange={setDecision} options={[{ key: "approved", label: "Allow cancellation" }, { key: "rejected", label: "Decline" }]} />
            <Field label={decision === "approved" ? "Note for your records" : "Reason, sent to the guest"} optional={decision === "approved"}>
              {(id) => <textarea id={id} rows={3} required={decision === "rejected"} value={message} onChange={(e) => setMessage(e.target.value)} />}
            </Field>
          </>
        ) : r.adminResponse && <div className="field"><span className="label">Your answer</span><div className="quote">{r.adminResponse}</div></div>}
      </div>
    </Sheet>
  );
}
