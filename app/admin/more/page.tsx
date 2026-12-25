import Link from "next/link";
import { SectionTiles } from "@/components/admin/AdminShell";
import Icon from "@/components/admin/icons";
import { PageHead } from "@/components/admin/ui";

export default function AdminMenuPage() {
  return (
    <>
      <PageHead title="Menu"><Link href="/admin/logout" prefetch={false} className="btn"><Icon name="logout" size={20} />Log out</Link></PageHead>
      <SectionTiles />
    </>
  );
}
