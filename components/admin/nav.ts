import type { IconName } from "./icons";

export type Counts = { bookings: number; cancellations: number; inquiries: number; reviews: number };
export type NavItem = { label: string; href: string; icon: IconName; count?: keyof Counts };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Reservations",
    items: [
      { label: "Home", href: "/admin/dashboard", icon: "home" },
      { label: "Bookings", href: "/admin/bookings", icon: "book", count: "bookings" },
      { label: "Cancellations", href: "/admin/cancellations", icon: "cancel", count: "cancellations" },
      { label: "Calendar", href: "/admin/availability", icon: "calendar" },
      { label: "Inquiries", href: "/admin/inquiries", icon: "chat", count: "inquiries" },
    ],
  },
  {
    title: "Places",
    items: [
      { label: "Businesses", href: "/admin/businesses", icon: "shop" },
      { label: "Room types", href: "/admin/room-types", icon: "bed" },
      { label: "Rooms", href: "/admin/rooms", icon: "door" },
    ],
  },
  {
    title: "Website",
    items: [
      { label: "Nature & tours", href: "/admin/tours", icon: "compass" },
      { label: "Events", href: "/admin/activities", icon: "flag" },
      { label: "Cultural events", href: "/admin/cultural-events", icon: "drum" },
      { label: "Transport", href: "/admin/services", icon: "boat" },
      { label: "Food menu", href: "/admin/menu", icon: "food" },
      { label: "Gallery", href: "/admin/gallery", icon: "photo" },
      { label: "Reviews", href: "/admin/testimonials", icon: "star", count: "reviews" },
      { label: "Settings", href: "/admin/settings", icon: "gear" },
    ],
  },
];

const all = NAV.flatMap((g) => g.items);
const pick = (label: string) => all.find((i) => i.label === label)!;
export const TABS = [pick("Home"), pick("Bookings"), pick("Calendar"), pick("Inquiries")];
