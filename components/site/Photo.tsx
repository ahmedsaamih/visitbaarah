import Image from "next/image";

/** Resizes our own photos; anything hosted elsewhere is shown as it is. */
export default function Photo({ src, alt, sizes, priority }: { src: string; alt: string; sizes: string; priority?: boolean }) {
  if (src.startsWith("/") || /^https:\/\/[a-z0-9.-]+\.vercel-storage\.com\//i.test(src)) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? undefined : "lazy"} />;
}
