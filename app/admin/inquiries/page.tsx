"use client";

import { useState } from "react";
import { api, fmtDay, fmtWhen, messageOf, whatsappLink } from "@/components/admin/client";
import Icon from "@/components/admin/icons";
import { Chips, ContactButtons, Empty, ListState, PageHead, Sheet, StatusTag, useFeedback, useList } from "@/components/admin/ui";

type Status = "new" | "replied" | "closed";
type Inquiry = {
  id: number; name: string; email: string | null; phone: string | null; message: string; preferredDate: string | null;
  status: Status; createdAt: string; business: { id: number; name: string } | null;
};
const TABS: { key: Status | "all"; label: string }[] = [
  { key: "new", label: "New" }, { key: "replied", label: "Replied" }, { key: "closed", label: "Closed" }, { key: "all", label: "All" },
];

export default function AdminInquiries() {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<Inquiry>("/api/admin/inquiries");
  const [tab, setTab] = useState<Status | "all">("new");
  const [openId, setOpenId] = useState<number | null>(null);
  const shown = items.filter((i) => tab === "all" || i.status === tab);
  const open = items.find((i) => i.id === openId);

  const run = async (work: Promise<unknown>, message: string) => {
    try {
      await work;
      toast(message);
      setOpenId(null);
      await reload();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };
  const setStatus = (i: Inquiry, status: Status, message: string) => run(api(`/api/admin/inquiries/${i.id}`, "PATCH", { status }), message);
  const remove = async (i: Inquiry) => {
    if ((await confirm({ title: "Delete this inquiry?", body: "This can't be undone.", action: "Delete", danger: true })) !== null) await run(api(`/api/admin/inquiries/${i.id}`, "DELETE"), "Deleted");
  };

  return (
    <>
      <PageHead title="Inquiries" />
      <Chips label="Inquiry status" value={tab} onChange={setTab} options={TABS.map((t) => ({ ...t, count: items.filter((i) => t.key === "all" || i.status === t.key).length }))} />
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0}
        empty={<Empty icon="chat" title={tab === "new" ? "No new inquiries" : "Nothing here"} />}>
        <ul className="list">
          {shown.map((i) => (
            <li key={i.id}>
              <button className="row" onClick={() => setOpenId(i.id)}>
                <span className="body">
                  <span className="title">{i.name}</span>
                  <span className="meta">{i.business?.name ?? "General question"}, {fmtWhen(i.createdAt)}</span>
                  <span className="meta clamp">{i.message}</span>
                </span>
                <span className="end"><StatusTag status={i.status} /></span>
              </button>
            </li>
          ))}
        </ul>
      </ListState>
      {open && (
        <Sheet title={open.name} onClose={() => setOpenId(null)} footer={
          <>
            <button className="btn danger" onClick={() => void remove(open)} aria-label="Delete inquiry"><Icon name="trash" size={20} /></button>
            {open.status !== "closed" && <button className="btn" onClick={() => void setStatus(open, "closed", "Closed")}>Close</button>}
            {open.status === "new"
              ? <button className="btn primary" onClick={() => void setStatus(open, "replied", "Marked as replied")}>Mark as replied</button>
              : <button className="btn" onClick={() => void setStatus(open, "new", "Moved back to new")}>Move to new</button>}
          </>
        }>
          <div className="stack">
            <div className="quote">{open.message}</div>
            <ContactButtons phone={open.phone} email={open.email} whatsapp={open.phone ? whatsappLink(open.phone) : undefined} />
            <dl className="facts">
              <div><dt>About</dt><dd>{open.business?.name ?? "General question"}</dd></div>
              {open.preferredDate && <div><dt>Preferred date</dt><dd>{fmtDay(open.preferredDate)}</dd></div>}
              {open.phone && <div><dt>Phone</dt><dd>{open.phone}</dd></div>}
              {open.email && <div><dt>Email</dt><dd>{open.email}</dd></div>}
              <div><dt>Sent</dt><dd>{fmtWhen(open.createdAt)}</dd></div>
            </dl>
          </div>
        </Sheet>
      )}
    </>
  );
}
