"use client";

import Link from "next/link";
import { useState } from "react";
import { api, messageOf } from "@/components/admin/client";
import Icon from "@/components/admin/icons";
import { AddButton, Chips, Empty, Field, FormFooter, ListState, PageHead, Segmented, Sheet, StatusTag, useFeedback, useList } from "@/components/admin/ui";
import type { Room, RoomType } from "@/components/admin/types";

type Draft = { id?: number; roomNumber: string; roomTypeId: string; floor: string; status: Room["status"]; notes: string };

export default function AdminRooms() {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<Room>("/api/admin/rooms");
  const types = useList<RoomType>("/api/admin/room-types");
  const [property, setProperty] = useState("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  const properties = [...new Map(items.filter((r) => r.business).map((r) => [String(r.business!.id), r.business!.name]))];
  const shown = items.filter((r) => property === "all" || String(r.businessId) === property);
  const add = () => setDraft({ roomNumber: "", roomTypeId: types.items.length === 1 ? String(types.items[0].id) : "", floor: "", status: "available", notes: "" });

  const save = async () => {
    if (!draft) return;
    await api(draft.id ? `/api/admin/rooms/${draft.id}` : "/api/admin/rooms", draft.id ? "PATCH" : "POST", draft);
    setDraft(null);
    toast("Saved");
    await reload();
  };
  const remove = async () => {
    if (!draft?.id || (await confirm({ title: `Delete room ${draft.roomNumber}?`, body: "Bookings are kept but lose their room, and its blocked dates are removed.", action: "Delete", danger: true })) === null) return;
    try {
      await api(`/api/admin/rooms/${draft.id}`, "DELETE");
      setDraft(null);
      toast("Deleted");
      await reload();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };
  const noTypes = !types.loading && !types.error && types.items.length === 0;

  return (
    <>
      <PageHead title="Rooms">{!noTypes && <AddButton onClick={add}>Add</AddButton>}</PageHead>
      {properties.length > 1 && <Chips label="Property" value={property} onChange={setProperty} options={[{ key: "all", label: "All" }, ...properties.map(([key, label]) => ({ key, label }))]} />}
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0} empty={
        noTypes
          ? <Empty icon="door" title="Add a room type first"><Link className="btn" href="/admin/room-types">Go to room types</Link></Empty>
          : <Empty icon="door" title="No rooms yet"><button className="btn" onClick={add}>Add the first one</button></Empty>
      }>
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id}>
              <button className="row" onClick={() => setDraft({ id: r.id, roomNumber: r.roomNumber, roomTypeId: String(r.roomTypeId), floor: r.floor === null ? "" : String(r.floor), status: r.status, notes: r.notes ?? "" })}>
                <span className="body">
                  <span className="title">Room {r.roomNumber}</span>
                  <span className="meta">{[r.roomType?.name, r.business?.name, r.floor !== null && `floor ${r.floor}`].filter(Boolean).join(", ")}</span>
                  {r.notes && <span className="meta clamp">{r.notes}</span>}
                </span>
                <span className="end"><StatusTag status={r.status} /></span>
                <Icon name="right" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </ListState>
      {draft && (
        <Sheet title={draft.id ? `Room ${draft.roomNumber}` : "Add room"} onClose={() => setDraft(null)} onSubmit={save} footer={<FormFooter onDelete={draft.id ? remove : undefined} />}>
          <div className="fields">
            <Segmented label="Room status" value={draft.status} onChange={(status) => set({ status })} options={[{ key: "available", label: "Available" }, { key: "occupied", label: "Occupied" }, { key: "maintenance", label: "Maintenance" }]} />
            <div className="pair">
              <Field label="Room number">{(id) => <input id={id} required maxLength={20} value={draft.roomNumber} onChange={(e) => set({ roomNumber: e.target.value })} />}</Field>
              <Field label="Floor" optional>{(id) => <input id={id} type="number" inputMode="numeric" value={draft.floor} onChange={(e) => set({ floor: e.target.value })} />}</Field>
            </div>
            <Field label="Room type">{(id) => (
              <select id={id} required value={draft.roomTypeId} onChange={(e) => set({ roomTypeId: e.target.value })}>
                <option value="">Choose a type</option>{types.items.map((t) => <option key={t.id} value={t.id}>{t.name}{t.business ? ` (${t.business.name})` : ""}</option>)}
              </select>)}</Field>
            <Field label="Notes" optional hint="Only you see these.">{(id) => <textarea id={id} rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
          </div>
        </Sheet>
      )}
    </>
  );
}
