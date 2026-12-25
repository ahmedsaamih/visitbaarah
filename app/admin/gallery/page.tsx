"use client";

import MediaManager from "@/components/admin/MediaManager";
import { PageHead } from "@/components/admin/ui";

export default function AdminGallery() {
  return (
    <>
      <PageHead title="Gallery" />
      <p className="muted">The first 20 photos show on the homepage.</p>
      <MediaManager entityType="gallery" entityId={0} />
    </>
  );
}
