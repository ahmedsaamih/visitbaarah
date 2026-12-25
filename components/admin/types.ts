export type BookingStatus = "pending" | "confirmed" | "checked_in" | "checked_out" | "rejected" | "cancelled";

export type Review = {
  id: number;
  guestName: string;
  guestCountry: string | null;
  rating: number;
  content: string;
  reviewStatus: "pending" | "submitted" | "approved" | "rejected";
  isPublished: boolean;
  isFeatured: boolean;
  stayDate: string | null;
  booking?: { id: number; referenceId: string } | null;
};

export type Business = {
  id: number;
  name: string;
  slug: string;
  businessType: string;
  description: string | null;
  shortDescription: string | null;
  coverPhotoUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  connectLinks: { type: string; value: string }[] | null;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
};

export type SeasonalRate = { startDate: string; endDate: string; nightlyRate: string; label?: string };

export type RoomType = {
  id: number;
  businessId: number | null;
  name: string;
  description: string | null;
  shortDescription: string | null;
  basePrice: string;
  maxGuests: number;
  bedType: string | null;
  size: string | null;
  amenities: string[] | null;
  isActive: boolean;
  sortOrder: number;
  seasonalRates: SeasonalRate[];
  maldivianDiscountPercent: string;
  business: { id: number; name: string } | null;
  rooms: { id: number }[];
  media: { id: number; url: string }[];
};

export type Room = {
  id: number;
  businessId: number | null;
  roomNumber: string;
  roomTypeId: number;
  floor: number | null;
  status: "available" | "occupied" | "maintenance";
  notes: string | null;
  roomType: { id: number; name: string } | null;
  business: { id: number; name: string } | null;
};

export type Booking = {
  id: number;
  referenceId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string | null;
  guestCountry: string | null;
  roomTypeId: number | null;
  assignedRoomId: number | null;
  checkIn: string;
  checkOut: string;
  numGuests: number;
  numRooms: number;
  totalAmount: string;
  status: BookingStatus;
  specialRequests: string | null;
  adminNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  roomType: { id: number; name: string } | null;
  assignedRoom: { id: number; roomNumber: string } | null;
  business: { id: number; name: string } | null;
  addons: { id: number; addonName: string; quantity: number; totalPrice: string }[];
  testimonials: Review[];
};
