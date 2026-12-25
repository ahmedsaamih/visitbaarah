import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { activities, businesses, culturalEvents, menuItems, rooms, services, tours } from "@/db/schema";
import { createCrud, type FieldMap } from "@/lib/admin-crud";

const priced: FieldMap = {
  name: "requiredText",
  description: "text",
  shortDescription: "text",
  price: "money",
  priceUnit: "raw",
  isActive: "bool",
  sortOrder: "int",
};

export const activitiesCrud = createCrud({
  scope: "Activities API",
  table: activities,
  fields: { ...priced, duration: "text" },
  list: () => db.query.activities.findMany({
    orderBy: [asc(activities.sortOrder), desc(activities.createdAt)],
    with: { media: true },
  }),
});

export const toursCrud = createCrud({
  scope: "Tours API",
  table: tours,
  fields: { ...priced, duration: "text" },
  list: () => db.query.tours.findMany({
    orderBy: [asc(tours.sortOrder), desc(tours.createdAt)],
    with: { media: true },
  }),
});

export const servicesCrud = createCrud({
  scope: "Services API",
  table: services,
  fields: { ...priced, price: "optionalMoney" },
  list: () => db.query.services.findMany({ orderBy: [asc(services.sortOrder), desc(services.createdAt)] }),
});

export const menuCrud = createCrud({
  scope: "Menu API",
  table: menuItems,
  fields: {
    name: "requiredText",
    description: "text",
    price: "money",
    category: "raw",
    isVegetarian: "bool",
    isAvailable: "bool",
    sortOrder: "int",
  },
  list: () => db.query.menuItems.findMany({ orderBy: [asc(menuItems.sortOrder), desc(menuItems.createdAt)] }),
});

export const culturalEventsCrud = createCrud({
  scope: "Cultural Events API",
  table: culturalEvents,
  fields: {
    name: "requiredText",
    category: "text",
    period: "text",
    description: "text",
    shortDescription: "text",
    isActive: "bool",
    sortOrder: "int",
  },
  list: () => db.query.culturalEvents.findMany({
    orderBy: [asc(culturalEvents.sortOrder), desc(culturalEvents.createdAt)],
    with: { media: true },
  }),
});

export const businessesCrud = createCrud({
  scope: "Businesses API",
  table: businesses,
  fields: {
    name: "requiredText",
    slug: "requiredText",
    businessType: "raw",
    description: "text",
    shortDescription: "text",
    coverPhotoUrl: "text",
    contactEmail: "text",
    contactPhone: "text",
    address: "text",
    connectLinks: "raw",
    isFeatured: "bool",
    isActive: "bool",
    sortOrder: "int",
  },
  list: () => db.query.businesses.findMany({
    orderBy: [asc(businesses.sortOrder), desc(businesses.createdAt)],
    with: { media: true },
  }),
});

export const roomsCrud = createCrud({
  scope: "Rooms API",
  table: rooms,
  fields: {
    roomNumber: "requiredText",
    roomTypeId: "int",
    businessId: "optionalInt",
    floor: "optionalInt",
    status: "raw",
    notes: "text",
  },
  list: () => db.query.rooms.findMany({
    orderBy: [asc(rooms.roomNumber)],
    with: { roomType: true, business: true },
  }),
});
