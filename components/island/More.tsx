"use client";

import { useRef } from "react";

/** A longer list that opens over the page, so that the text beside the island stays short. */
export default function More({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn line" onClick={() => box.current!.showModal()}>{label}</button>
      <dialog ref={box} className="more" aria-label={title} onClick={(e) => { if (e.target === box.current) box.current!.close(); }}>
        <div>
          <h3>{title}</h3>
          {children}
          <button type="button" className="btn green" onClick={() => box.current!.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
