"use client";

import Link from "next/link";
import { useState } from "react";
import { api, messageOf } from "@/components/admin/client";
import Icon from "@/components/admin/icons";
import MediaManager, { WidePhoto } from "@/components/admin/MediaManager";
import { AddButton, Empty, Field, FormFooter, ListState, PageHead, SearchBox, Sheet, Switch, useFeedback, useList } from "@/components/admin/ui";
import type { Business } from "@/components/admin/types";

const TYPES: Record<string, string> = {
  guesthouse: "Guesthouse", restaurant: "Restaurant", cafe: "Café", transport: "Transport", tour_guide: "Tour guide",
  dive_shop: "Dive shop", grocery: "Grocery", spa: "Spa", other: "Other",
};
const LINKS: Record<string, { label: string; placeholder: string }> = {
  whatsapp: { label: "WhatsApp", placeholder: "+960 700 0000" },
  phone: { label: "Phone", placeholder: "+960 700 0000" },
  viber: { label: "Viber", placeholder: "+960 700 0000" },
  instagram: { label: "Instagram", placeholder: "@username" },
  website: { label: "Website", placeholder: "https://" },
};

type Draft = Omit<Business, "id" | "connectLinks"> & { id?: number; connectLinks: { type: string; value: string }[] };
const BLANK: Draft = {
  name: "", slug: "", businessType: "guesthouse", description: "", shortDescription: "", coverPhotoUrl: "", contactEmail: "", contactPhone: "",
  address: "", connectLinks: [], isFeatured: false, isActive: true, sortOrder: 0,
};

export default function AdminBusinesses() {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<Business>("/api/admin/businesses");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const query = search.trim().toLowerCase();
  const shown = items.filter((b) => !query || b.name.toLowerCase().includes(query) || TYPES[b.businessType]?.toLowerCase().includes(query));
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });
  const setLink = (index: number, patch: Partial<{ type: string; value: string }>) =>
    draft && set({ connectLinks: draft.connectLinks.map((l, i) => (i === index ? { ...l, ...patch } : l)) });

  const save = async () => {
    if (!draft) return;
    const body = { ...draft, connectLinks: draft.connectLinks.map((l) => ({ ...l, value: l.value.trim() })).filter((l) => l.value) };
    const saved = await api<Business>(draft.id ? `/api/admin/businesses/${draft.id}` : "/api/admin/businesses", draft.id ? "PATCH" : "POST", body);
    if (draft.id) {
      setDraft(null);
      toast("Saved");
    } else {
      setDraft({ ...body, id: saved.id, slug: saved.slug });
      toast("Saved. Now add photos.");
    }
    await reload();
  };
  const remove = async () => {
    if (!draft?.id || (await confirm({ title: `Delete "${draft.name}"?`, body: "Its photos and inquiries are deleted too. Bookings are kept. To take it off the website for now, turn off \"Show on website\" instead.", action: "Delete", danger: true })) === null) return;
    try {
      await api(`/api/admin/businesses/${draft.id}`, "DELETE");
      setDraft(null);
      toast("Deleted");
      await reload();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };

  return (
    <>
      <PageHead title="Businesses"><AddButton onClick={() => setDraft(BLANK)}>Add</AddButton></PageHead>
      {items.length > 6 && <div className="toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search businesses" /></div>}
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0} empty={<Empty icon="shop" title={query ? "No matching businesses" : "No businesses yet"} />}>
        <ul className="list">
          {shown.map((b) => (
            <li key={b.id}>
              <button className={`row ${b.isActive ? "" : "off"}`} onClick={() => setDraft({ ...b, connectLinks: b.connectLinks ?? [] })}>
                {b.coverPhotoUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img className="thumb" src={b.coverPhotoUrl} alt="" loading="lazy" />
                  : <span className="thumb"><Icon name="shop" /></span>}
                <span className="body"><span className="title">{b.name}</span><span className="meta">{TYPES[b.businessType] ?? b.businessType}</span></span>
                <span className="end">{!b.isActive ? <span className="tag">Hidden</span> : b.isFeatured && <span className="tag green">On homepage</span>}</span>
                <Icon name="right" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </ListState>

      {draft && (
        <Sheet key={draft.id ?? "new"} title={draft.id ? "Edit business" : "Add business"} onClose={() => setDraft(null)} onSubmit={save}
          footer={<FormFooter onDelete={draft.id ? remove : undefined} saveLabel={draft.id ? "Save" : "Save and add photos"} />}>
          {draft.id && (
            <div className="contact" style={{ marginBottom: 18 }}>
              <a className="btn" href={`/businesses/${draft.slug}`} target="_blank" rel="noreferrer"><Icon name="external" size={19} />View page</a>
              {draft.businessType === "guesthouse" && <Link className="btn" href={`/admin/room-types?business=${draft.id}`}><Icon name="bed" size={19} />Room types</Link>}
            </div>
          )}
          <div className="fields two">
            <Field label="Name" full>{(id) => <input id={id} required maxLength={100} value={draft.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Type" full>{(id) => <select id={id} value={draft.businessType} onChange={(e) => set({ businessType: e.target.value })}>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}</Field>
            <div className="field full"><span className="label">Cover photo</span><WidePhoto label="Cover photo" url={draft.coverPhotoUrl ?? ""} entityType="cover" onChange={(url) => set({ coverPhotoUrl: url })} /></div>
            <Field label="Short description" optional full hint="Shown on the card.">{(id) => <input id={id} maxLength={255} value={draft.shortDescription ?? ""} onChange={(e) => set({ shortDescription: e.target.value })} />}</Field>
            <Field label="Full description" optional full>{(id) => <textarea id={id} rows={5} value={draft.description ?? ""} onChange={(e) => set({ description: e.target.value })} />}</Field>
            <h3 className="fieldset-title full">Contact</h3>
            <Field label="Phone" optional>{(id) => <input id={id} type="tel" maxLength={30} value={draft.contactPhone ?? ""} onChange={(e) => set({ contactPhone: e.target.value })} />}</Field>
            <Field label="Email" optional>{(id) => <input id={id} type="email" value={draft.contactEmail ?? ""} onChange={(e) => set({ contactEmail: e.target.value })} />}</Field>
            <Field label="Address" optional full>{(id) => <input id={id} value={draft.address ?? ""} onChange={(e) => set({ address: e.target.value })} />}</Field>
            <div className="field full">
              <span className="label">Contact buttons <span className="opt">(optional)</span></span>
              {draft.connectLinks.map((link, i) => (
                <div key={i} className="toolbar" style={{ margin: 0 }}>
                  <select style={{ width: 136, flexShrink: 0 }} aria-label="Button type" value={link.type} onChange={(e) => setLink(i, { type: e.target.value })}>
                    {Object.entries(LINKS).map(([v, l]) => <option key={v} value={v}>{l.label}</option>)}
                  </select>
                  <input className="grow" aria-label={LINKS[link.type]?.label} placeholder={LINKS[link.type]?.placeholder} value={link.value} onChange={(e) => setLink(i, { value: e.target.value })} />
                  <button type="button" className="icon-btn" aria-label="Remove button" onClick={() => set({ connectLinks: draft.connectLinks.filter((_, n) => n !== i) })}><Icon name="close" size={20} /></button>
                </div>
              ))}
              <button type="button" className="btn" onClick={() => set({ connectLinks: [...draft.connectLinks, { type: "whatsapp", value: "" }] })}><Icon name="plus" size={19} />Add a button</button>
            </div>
            <h3 className="fieldset-title full">Website</h3>
            <Switch label="Show on website" checked={draft.isActive} onChange={(v) => set({ isActive: v })} />
            <Switch label="Feature on the homepage" note="The homepage has room for 6." checked={draft.isFeatured} onChange={(v) => set({ isFeatured: v })} />
            <Field label="Position on the page" full hint="Lower numbers come first.">{(id) => <input id={id} type="number" inputMode="numeric" value={draft.sortOrder} onChange={(e) => set({ sortOrder: Number(e.target.value) })} />}</Field>
            {draft.id && <Field label="Web address" full hint="Changing this breaks links already shared.">{(id) => <input id={id} required maxLength={100} value={draft.slug} onChange={(e) => set({ slug: e.target.value })} />}</Field>}
          </div>
          {draft.id && <MediaManager entityType="business" entityId={draft.id} />}
        </Sheet>
      )}
    </>
  );
}
