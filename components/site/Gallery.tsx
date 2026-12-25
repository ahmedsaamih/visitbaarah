"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/admin/icons";
import Photo from "./Photo";

type Item = { id: number; url: string };

export default function Gallery({ photos, label }: { photos: Item[]; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      <div className="gallery">
        {photos.map((p, i) => (
          <button key={p.id} onClick={() => setAt(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
            <Photo src={p.url} alt="" sizes="(min-width: 900px) 280px, 50vw" />
          </button>
        ))}
      </div>
      {at !== null && <Viewer photos={photos} label={label} at={at} onMove={setAt} onClose={() => setAt(null)} />}
    </>
  );
}

function Viewer({ photos, label, at, onMove, onClose }: { photos: Item[]; label: string; at: number; onMove: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => { dialog?.close(); document.documentElement.style.overflow = ""; };
  }, []);
  const step = (by: number) => onMove((at + by + photos.length) % photos.length);
  return (
    <dialog ref={ref} className="viewer on-dark" aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photos[at].url} alt={`${label}, photo ${at + 1}`} />
      <button className="close" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      {photos.length > 1 && (
        <>
          <button className="prev" aria-label="Previous photo" onClick={() => step(-1)}><Icon name="left" /></button>
          <span className="at" aria-live="polite">{at + 1} / {photos.length}</span>
          <button className="next" aria-label="Next photo" onClick={() => step(1)}><Icon name="right" /></button>
        </>
      )}
    </dialog>
  );
}
