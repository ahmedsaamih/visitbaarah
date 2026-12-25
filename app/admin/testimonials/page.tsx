"use client";

import { useState } from "react";
import { api, messageOf } from "@/components/admin/client";
import { AddButton, Chips, Empty, Field, FormFooter, ListState, PageHead, Segmented, Sheet, Switch, useFeedback, useList } from "@/components/admin/ui";
import type { Review } from "@/components/admin/types";

type State = "waiting" | "live" | "hidden" | "invited";
const stateOf = (r: Review): State =>
  r.reviewStatus === "submitted" ? "waiting" : r.reviewStatus === "pending" ? "invited" : r.reviewStatus === "approved" && r.isPublished ? "live" : "hidden";
const STATES: { key: State; label: string }[] = [
  { key: "waiting", label: "To approve" }, { key: "live", label: "On website" }, { key: "hidden", label: "Hidden" }, { key: "invited", label: "Waiting for guest" },
];
const TONE: Record<State, string> = { waiting: "amber", live: "green", hidden: "", invited: "" };

type Draft = { id?: number; guestName: string; guestCountry: string; rating: number; content: string; stayDate: string; live: boolean; isFeatured: boolean; state?: State };
const BLANK: Draft = { guestName: "", guestCountry: "", rating: 5, content: "", stayDate: "", live: true, isFeatured: false };

export default function AdminReviews() {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<Review>("/api/admin/testimonials");
  const [picked, setTab] = useState<State | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const tab = picked ?? (items.some((r) => stateOf(r) === "waiting") ? "waiting" : "live");
  const shown = items.filter((r) => stateOf(r) === tab);

  const edit = (r: Review) => setDraft({
    id: r.id, guestName: r.guestName, guestCountry: r.guestCountry ?? "", rating: r.rating, content: r.content,
    stayDate: r.stayDate ?? "", live: stateOf(r) === "live" || stateOf(r) === "waiting", isFeatured: r.isFeatured, state: stateOf(r),
  });
  const save = async () => {
    if (!draft) return;
    const body = {
      guestName: draft.guestName, guestCountry: draft.guestCountry, rating: draft.rating, content: draft.content, stayDate: draft.stayDate,
      reviewStatus: draft.live ? "approved" : "rejected", isPublished: draft.live, isFeatured: draft.live && draft.isFeatured,
    };
    await api(draft.id ? `/api/admin/testimonials/${draft.id}` : "/api/admin/testimonials", draft.id ? "PATCH" : "POST", body);
    toast(draft.live ? "Review is on the website" : "Review hidden");
    setDraft(null);
    await reload();
  };
  const remove = async () => {
    if (!draft?.id || (await confirm({ title: `Delete the review by ${draft.guestName}?`, body: "This can't be undone.", action: "Delete", danger: true })) === null) return;
    try {
      await api(`/api/admin/testimonials/${draft.id}`, "DELETE");
      setDraft(null);
      toast("Deleted");
      await reload();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  return (
    <>
      <PageHead title="Reviews"><AddButton onClick={() => setDraft(BLANK)}>Add</AddButton></PageHead>
      <Chips label="Review status" value={tab} onChange={setTab} options={STATES.map((s) => ({ ...s, count: items.filter((r) => stateOf(r) === s.key).length }))} />
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0} empty={<Empty icon="star" title="No reviews here" />}>
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id}>
              <button className="row" onClick={() => edit(r)}>
                <span className="body">
                  <span className="title">{r.guestName}{r.guestCountry && <span className="muted" style={{ fontWeight: 400 }}>, {r.guestCountry}</span>}</span>
                  {tab !== "invited" && <span className="star-text" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}</span>}
                  <span className="meta clamp">{r.content || (r.booking ? `Booking ${r.booking.referenceId}` : "")}</span>
                </span>
                {r.isFeatured && <span className="end"><span className={`tag ${TONE.live}`}>Shown first</span></span>}
              </button>
            </li>
          ))}
        </ul>
      </ListState>
      {draft && (
        <Sheet title={draft.id ? "Review" : "Add review"} onClose={() => setDraft(null)} onSubmit={draft.state === "invited" ? undefined : save}
          footer={draft.state === "invited"
            ? <button className="btn danger" onClick={remove}>Delete invitation</button>
            : <FormFooter onDelete={draft.id ? remove : undefined} saveLabel={draft.state === "waiting" ? (draft.live ? "Publish" : "Hide") : "Save"} />}>
          {draft.state === "invited" ? (
            <p>{draft.guestName} was emailed a review link and hasn&apos;t answered yet.</p>
          ) : (
            <div className="fields two">
              <div className="full">
                <Segmented label="Where this review shows" value={draft.live ? "live" : "hidden"} onChange={(v) => set({ live: v === "live" })} options={[{ key: "live", label: "On website" }, { key: "hidden", label: "Hidden" }]} />
              </div>
              <Field label="Review" full>{(id) => <textarea id={id} rows={5} required value={draft.content} onChange={(e) => set({ content: e.target.value })} />}</Field>
              <div className="field full">
                <span className="label">Rating</span>
                <div className="stars" role="group" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={n <= draft.rating ? "on" : ""} aria-pressed={n === draft.rating} aria-label={`${n} out of 5`} onClick={() => set({ rating: n })}>★</button>)}
                </div>
              </div>
              <Field label="Guest name">{(id) => <input id={id} required maxLength={100} value={draft.guestName} onChange={(e) => set({ guestName: e.target.value })} />}</Field>
              <Field label="Country" optional>{(id) => <input id={id} maxLength={100} value={draft.guestCountry} onChange={(e) => set({ guestCountry: e.target.value })} />}</Field>
              <Field label="Stay date" optional full>{(id) => <input id={id} type="date" value={draft.stayDate} onChange={(e) => set({ stayDate: e.target.value })} />}</Field>
              {draft.live && <Switch label="Show this review first" note="Replaces the one shown first now." checked={draft.isFeatured} onChange={(v) => set({ isFeatured: v })} />}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
