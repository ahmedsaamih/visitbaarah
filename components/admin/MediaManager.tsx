"use client";

import { useState } from "react";
import Icon from "./icons";
import { api, messageOf, uploadPhoto } from "./client";
import { Sheet, useFeedback, useList } from "./ui";

export type MediaItem = { id: number; url: string; alt: string | null };
export type PhotoOwner = "room_type" | "activity" | "tour" | "business" | "gallery" | "cultural_event";

/** Photo grid with upload. The first photo is the one shown on the site's cards. */
export default function MediaManager({ entityType, entityId, onChange }: { entityType: PhotoOwner; entityId: number; onChange?: () => void }) {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<MediaItem>(`/api/admin/media?entityType=${entityType}&entityId=${entityId}`);
  const [progress, setProgress] = useState("");
  const [open, setOpen] = useState<MediaItem | null>(null);
  const isGallery = entityType === "gallery";

  const refresh = async () => { await reload(); onChange?.(); };

  const upload = async (files: File[]) => {
    let done = 0;
    try {
      for (const file of files) {
        setProgress(files.length > 1 ? `${done + 1} of ${files.length}` : "Uploading");
        await uploadPhoto(file, entityType, entityId);
        done++;
      }
      toast(done === 1 ? "Photo added" : `${done} photos added`);
    } catch (err) {
      toast(messageOf(err), true);
    } finally {
      setProgress("");
      if (done) await refresh();
    }
  };

  const act = async (work: Promise<unknown>, message: string) => {
    try {
      await work;
      toast(message);
      setOpen(null);
      await refresh();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };
  const remove = async (item: MediaItem) => {
    if ((await confirm({ title: "Delete this photo?", body: "It will disappear from the website too.", action: "Delete photo", danger: true })) === null) return;
    await act(api(`/api/admin/media/${item.id}`, "DELETE"), "Photo deleted");
  };

  return (
    <div className="photos">
      {!isGallery && <div className="label">Photos</div>}
      {error && <div className="notice red">{error}</div>}
      <div className="grid">
        <label className="photo-add">
          <Icon name="plus" size={26} />{progress || "Add photos"}
          <input type="file" accept="image/*" multiple disabled={!!progress} aria-label="Add photos"
            onChange={(e) => {
              e.stopPropagation(); // uploads save at once, so they don't count as unsaved form changes
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length) void upload(files);
            }} />
        </label>
        {!loading && items.map((item, i) => (
          <button type="button" key={item.id} className="photo" onClick={() => setOpen(item)} aria-label={`Photo ${i + 1}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt="" loading="lazy" />
            {i === 0 && !isGallery && <span className="tag green">Cover</span>}
            {isGallery && i >= 20 && <span className="tag">Not shown</span>}
          </button>
        ))}
      </div>
      {open && (
        <Sheet title="Photo" onClose={() => setOpen(null)} footer={
          <>
            <button type="button" className="btn danger" onClick={() => void remove(open)}><Icon name="trash" size={20} />Delete</button>
            {items[0]?.id !== open.id && (
              <button type="button" className="btn primary" onClick={() => void act(api(`/api/admin/media/${open.id}`, "PATCH"), isGallery ? "Moved to first" : "Cover photo changed")}>
                {isGallery ? "Move to first" : "Use as cover"}
              </button>
            )}
          </>
        }>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="photo-large" src={open.url} alt={open.alt ?? ""} />
        </Sheet>
      )}
    </div>
  );
}

/** A single wide photo that saves its URL through onChange. */
export function WidePhoto({ url, label, entityType, onChange }: { url: string; label: string; entityType: string; onChange: (url: string) => void }) {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const pick = async (file: File) => {
    setBusy(true);
    try {
      onChange((await uploadPhoto(file, entityType)).url);
    } catch (err) {
      toast(messageOf(err), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <label className={`wide-photo ${url ? "" : "blank"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" />}
      <span className="btn">{busy ? "Uploading" : url ? "Change" : "Add photo"}</span>
      <input className="file-hidden" type="file" accept="image/*" disabled={busy} aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void pick(file);
        }} />
    </label>
  );
}
