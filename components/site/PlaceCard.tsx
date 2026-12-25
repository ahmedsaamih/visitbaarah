import Link from "next/link";
import Icon, { type IconName } from "@/components/admin/icons";
import { placeType } from "@/lib/places";
import Photo from "./Photo";

export type Place = {
  id: number; name: string; slug: string; businessType: string; shortDescription: string | null;
  coverPhotoUrl: string | null; media: { url: string }[];
};
const ICONS: Record<string, IconName> = { stay: "bed", eat: "food", transport: "boat", explore: "compass", other: "shop" };

export default function PlaceCard({ place, heading: Heading = "h3" }: { place: Place; heading?: "h2" | "h3" }) {
  const { label, group } = placeType(place.businessType);
  const photo = place.coverPhotoUrl || place.media[0]?.url;
  return (
    <li className="card">
      <div className={`pic ${photo ? "" : "blank"}`}>{photo ? <Photo src={photo} alt="" sizes="(min-width: 900px) 380px, (min-width: 600px) 50vw, 100vw" /> : <Icon name={ICONS[group]} size={46} />}</div>
      <Heading className="name"><Link href={`/businesses/${place.slug}`} className="cover">{place.name}</Link></Heading>
      <p className="kind">{label}</p>
      {place.shortDescription && place.shortDescription.toLowerCase() !== label.toLowerCase() && <p className="body">{place.shortDescription}</p>}
    </li>
  );
}
