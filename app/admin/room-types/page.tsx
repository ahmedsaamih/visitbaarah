"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, fmtMoney, messageOf } from "@/components/admin/client";
import Icon from "@/components/admin/icons";
import MediaManager from "@/components/admin/MediaManager";
import { AddButton, Chips, Empty, Field, FormFooter, ListState, PageHead, Sheet, Switch, useFeedback, useList } from "@/components/admin/ui";
import type { Business, RoomType, SeasonalRate } from "@/components/admin/types";

type Draft = {
  id?: number; name: string; businessId: string; basePrice: string; maxGuests: string; bedType: string; size: string; amenities: string;
  shortDescription: string; description: string; isActive: boolean; sortOrder: string; seasonalRates: SeasonalRate[]; maldivianDiscountPercent: string;
};
const BLANK: Draft = {
  name: "", businessId: "", basePrice: "", maxGuests: "2", bedType: "", size: "", amenities: "", shortDescription: "", description: "",
  isActive: true, sortOrder: "0", seasonalRates: [], maldivianDiscountPercent: "0",
};

export default function AdminRoomTypes() {
  return <Suspense><RoomTypes /></Suspense>;
}

function RoomTypes() {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<RoomType>("/api/admin/room-types");
  const businesses = useList<Business>("/api/admin/businesses");
  const [property, setProperty] = useState(useSearchParams().get("business") ?? "all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const properties = businesses.items.filter((b) => b.businessType === "guesthouse" || items.some((t) => t.businessId === b.id));
  const shown = items.filter((t) => property === "all" || String(t.businessId) === property);
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  const add = () => setDraft({ ...BLANK, businessId: property !== "all" ? property : properties.length === 1 ? String(properties[0].id) : "" });
  const edit = (t: RoomType) => setDraft({
    id: t.id, name: t.name, businessId: String(t.businessId ?? ""), basePrice: t.basePrice, maxGuests: String(t.maxGuests), bedType: t.bedType ?? "",
    size: t.size ?? "", amenities: (t.amenities ?? []).join(", "), shortDescription: t.shortDescription ?? "", description: t.description ?? "",
    isActive: t.isActive, sortOrder: String(t.sortOrder), seasonalRates: t.seasonalRates, maldivianDiscountPercent: String(Number(t.maldivianDiscountPercent)),
  });
  const save = async () => {
    if (!draft) return;
    const body = { ...draft, amenities: draft.amenities.split(",").map((a) => a.trim()).filter(Boolean) };
    const saved = await api<RoomType>(draft.id ? `/api/admin/room-types/${draft.id}` : "/api/admin/room-types", draft.id ? "PATCH" : "POST", body);
    if (draft.id) {
      setDraft(null);
      toast("Saved");
    } else {
      setDraft({ ...draft, id: saved.id });
      toast("Saved. Now add photos.");
    }
    await reload();
  };
  const remove = async () => {
    if (!draft?.id) return;
    const rooms = items.find((t) => t.id === draft.id)?.rooms.length ?? 0;
    const body = rooms ? `Its ${rooms === 1 ? "room is" : `${rooms} rooms are`} deleted too. Bookings are kept but lose their room.` : "This can't be undone.";
    if ((await confirm({ title: `Delete "${draft.name}"?`, body, action: "Delete", danger: true })) === null) return;
    try {
      await api(`/api/admin/room-types/${draft.id}`, "DELETE");
      setDraft(null);
      toast("Deleted");
      await reload();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };

  return (
    <>
      <PageHead title="Room types"><AddButton onClick={add}>Add</AddButton></PageHead>
      {properties.length > 1 && (
        <Chips label="Property" value={property} onChange={setProperty} options={[{ key: "all", label: "All" }, ...properties.map((b) => ({ key: String(b.id), label: b.name }))]} />
      )}
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0} empty={<Empty icon="bed" title="No room types yet"><button className="btn" onClick={add}>Add the first one</button></Empty>}>
        <ul className="list">
          {shown.map((t) => (
            <li key={t.id}>
              <button className={`row ${t.isActive ? "" : "off"}`} onClick={() => edit(t)}>
                {t.media[0]
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img className="thumb" src={t.media[0].url} alt="" loading="lazy" />
                  : <span className="thumb"><Icon name="bed" /></span>}
                <span className="body">
                  <span className="title">{t.name}</span>
                  <span className="meta">{t.business?.name ?? "No property"}</span>
                  <span className="meta">{[`${t.rooms.length} ${t.rooms.length === 1 ? "room" : "rooms"}`, `sleeps ${t.maxGuests}`, t.bedType].filter(Boolean).join(", ")}</span>
                </span>
                <span className="end"><span className="num">{fmtMoney(t.basePrice)}</span>{!t.isActive && <span className="tag">Hidden</span>}</span>
                <Icon name="right" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </ListState>

      {draft && (
        <Sheet key={draft.id ?? "new"} title={draft.id ? "Edit room type" : "Add room type"} onClose={() => setDraft(null)} onSubmit={save}
          footer={<FormFooter onDelete={draft.id ? remove : undefined} saveLabel={draft.id ? "Save" : "Save and add photos"} />}>
          <div className="fields two">
            <Field label="Name" full>{(id) => <input id={id} required maxLength={100} value={draft.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Property" full>{(id) => (
              <select id={id} required value={draft.businessId} onChange={(e) => set({ businessId: e.target.value })}>
                <option value="">Choose a property</option>{properties.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>)}</Field>
            <div className="pair full">
              <Field label="Price per night">{(id) => <div className="affix"><span>$</span><input id={id} type="number" inputMode="decimal" min={0} step="0.01" required value={draft.basePrice} onChange={(e) => set({ basePrice: e.target.value })} /></div>}</Field>
              <Field label="Sleeps">{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={20} required value={draft.maxGuests} onChange={(e) => set({ maxGuests: e.target.value })} />}</Field>
              <Field label="Bed">{(id) => <input id={id} maxLength={50} placeholder="King" value={draft.bedType} onChange={(e) => set({ bedType: e.target.value })} />}</Field>
              <Field label="Size">{(id) => <input id={id} maxLength={50} placeholder="28 sqm" value={draft.size} onChange={(e) => set({ size: e.target.value })} />}</Field>
            </div>
            <Field label="Amenities" optional full hint="Separate with commas.">{(id) => <input id={id} placeholder="Air conditioning, Wi-Fi, Sea view" value={draft.amenities} onChange={(e) => set({ amenities: e.target.value })} />}</Field>
            <Field label="Short description" optional full>{(id) => <input id={id} maxLength={255} value={draft.shortDescription} onChange={(e) => set({ shortDescription: e.target.value })} />}</Field>
            <Field label="Full description" optional full>{(id) => <textarea id={id} rows={4} value={draft.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
          </div>
          <div className="fields">
            <h3 className="fieldset-title">Special prices</h3>
            <Rates rates={draft.seasonalRates} onChange={(seasonalRates) => set({ seasonalRates })} />
            <Field label="Discount for Maldivians (%)">{(id) => <input id={id} type="number" inputMode="decimal" min={0} max={100} step="0.01" value={draft.maldivianDiscountPercent} onChange={(e) => set({ maldivianDiscountPercent: e.target.value })} />}</Field>
            <h3 className="fieldset-title">Website</h3>
            <Switch label="Available to book" checked={draft.isActive} onChange={(v) => set({ isActive: v })} />
            <Field label="Position on the page" hint="Lower numbers come first.">{(id) => <input id={id} type="number" inputMode="numeric" value={draft.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} />}</Field>
          </div>
          {draft.id && <MediaManager entityType="room_type" entityId={draft.id} onChange={reload} />}
        </Sheet>
      )}
    </>
  );
}

function Rates({ rates, onChange }: { rates: SeasonalRate[]; onChange: (rates: SeasonalRate[]) => void }) {
  const set = (index: number, patch: Partial<SeasonalRate>) => onChange(rates.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const overlap = rates.some((a, i) => rates.some((b, j) => j > i && a.startDate && b.startDate && a.startDate <= b.endDate && b.startDate <= a.endDate));
  const swap = (i: number) => { const next = [...rates]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; onChange(next); };
  return (
    <>
      {rates.map((rate, i) => (
        <div key={i} className="panel pad fields" style={{ margin: 0 }}>
          <div className="toolbar" style={{ margin: 0, alignItems: "end" }}>
            <div className="grow"><Field label="Name" optional>{(id) => <input id={id} maxLength={80} placeholder="Peak season" value={rate.label ?? ""} onChange={(e) => set(i, { label: e.target.value })} />}</Field></div>
            {i > 0 && <button type="button" className="icon-btn" aria-label="Move up" onClick={() => swap(i)}><Icon name="up" size={20} /></button>}
            <button type="button" className="icon-btn" aria-label="Remove this price" onClick={() => onChange(rates.filter((_, n) => n !== i))}><Icon name="trash" size={20} /></button>
          </div>
          <div className="pair">
            <Field label="First night">{(id) => <input id={id} type="date" required value={rate.startDate} onChange={(e) => set(i, { startDate: e.target.value })} />}</Field>
            <Field label="Last night">{(id) => <input id={id} type="date" required min={rate.startDate || undefined} value={rate.endDate} onChange={(e) => set(i, { endDate: e.target.value })} />}</Field>
          </div>
          <Field label="Price per night">{(id) => <div className="affix"><span>$</span><input id={id} type="number" inputMode="decimal" min={0} step="0.01" required value={rate.nightlyRate} onChange={(e) => set(i, { nightlyRate: e.target.value })} /></div>}</Field>
        </div>
      ))}
      {overlap && <div className="notice">Some dates overlap. The price higher in the list is used.</div>}
      <button type="button" className="btn" onClick={() => onChange([...rates, { startDate: "", endDate: "", nightlyRate: "", label: "" }])}><Icon name="plus" size={19} />Add price for dates</button>
    </>
  );
}
