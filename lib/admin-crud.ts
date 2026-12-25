import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { eq, getTableColumns, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { verifySession } from "@/lib/auth";

/** An error whose message is safe to show to the admin. */
export class AdminInputError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

type Row = Record<string, unknown>;
export type FieldKind = "text" | "requiredText" | "int" | "optionalInt" | "money" | "optionalMoney" | "bool" | "json" | "date" | "raw";
export type FieldMap = Record<string, FieldKind>;

/** Read only whitelisted fields and convert each to what its column accepts. */
export function readFields(data: unknown, fields: FieldMap, partial: boolean): Row {
  const source = (data && typeof data === "object" ? data : {}) as Row;
  const out: Row = {};
  for (const [key, kind] of Object.entries(fields)) {
    const value = source[key];
    if (value === undefined) {
      if (!partial && (kind === "requiredText" || kind === "money")) throw new AdminInputError(`${labelFor(key)} is required.`);
      continue;
    }
    const blank = value === null || (typeof value === "string" && value.trim() === "");
    switch (kind) {
      case "requiredText":
        if (blank) throw new AdminInputError(`${labelFor(key)} is required.`);
        out[key] = String(value).trim();
        break;
      case "text":
      case "date":
        out[key] = blank ? null : String(value).trim();
        break;
      case "money":
      case "optionalMoney": {
        if (blank) {
          if (kind === "money") throw new AdminInputError(`${labelFor(key)} is required.`);
          out[key] = null;
          break;
        }
        const amount = Number(value);
        if (!Number.isFinite(amount) || amount < 0) throw new AdminInputError(`${labelFor(key)} must be 0 or more.`);
        out[key] = amount.toFixed(2);
        break;
      }
      case "int":
        out[key] = Math.trunc(Number(value)) || 0;
        break;
      case "optionalInt":
        out[key] = blank || !Number.isFinite(Number(value)) ? null : Math.trunc(Number(value));
        break;
      case "bool":
        out[key] = value === true;
        break;
      default:
        out[key] = value;
    }
  }
  return out;
}

function labelFor(key: string) {
  const words = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Turn any thrown error into a response the admin can act on. */
export function errorResponse(scope: string, error: unknown) {
  if (error instanceof AdminInputError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const pg = ((error as { cause?: unknown })?.cause ?? error) as { code?: string };
  if (pg?.code === "23505") {
    return NextResponse.json({ error: "That name or number is already in use." }, { status: 409 });
  }
  if (pg?.code === "22001") {
    return NextResponse.json({ error: "One of the fields is too long." }, { status: 400 });
  }
  console.error(`[${scope}]`, error);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export function parseId(value: string) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AdminInputError("Not found", 404);
  return id;
}

export async function requireAdmin() {
  if (!(await verifySession())) throw new AdminInputError("Your session has ended. Please log in again.", 401);
}

export function refreshSite() {
  revalidateTag("homepage", "max");
}

/** Pick a slug that isn't taken yet: "beach-walk", "beach-walk-2", … */
export async function uniqueSlug(table: PgTable, wanted: string) {
  const column = getTableColumns(table).slug;
  const base = (slugify(wanted) || "item").slice(0, 90);
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    const [taken] = await db.select({ slug: column }).from(table).where(eq(column, candidate)).limit(1);
    if (!taken) return candidate;
  }
}

type Ctx = { params: Promise<{ id: string }> };

type CrudConfig = {
  scope: string;
  table: PgTable;
  fields: FieldMap;
  list: () => Promise<unknown>;
};

/** Standard list / create / update / delete handlers for a simple content table. */
export function createCrud({ scope, table, fields, list }: CrudConfig) {
  const columns = getTableColumns(table);
  const byId = (id: number): SQL => eq(columns.id, id);

  return {
    async GET() {
      try {
        await requireAdmin();
        return NextResponse.json(await list());
      } catch (error) {
        return errorResponse(scope, error);
      }
    },
    async POST(request: Request) {
      try {
        await requireAdmin();
        const data = await request.json();
        // The slug is always generated here, so a missing one is fine.
        const values = readFields(columns.slug ? { ...data, slug: data.slug || data.name } : data, fields, false);
        if (columns.slug) values.slug = await uniqueSlug(table, String(data.slug || values.name || ""));
        const [created] = await db.insert(table).values(values as never).returning();
        refreshSite();
        return NextResponse.json(created, { status: 201 });
      } catch (error) {
        return errorResponse(scope, error);
      }
    },
    async PATCH(request: Request, { params }: Ctx) {
      try {
        await requireAdmin();
        const id = parseId((await params).id);
        const values = readFields(await request.json(), fields, true);
        if (typeof values.slug === "string") {
          values.slug = slugify(values.slug);
          if (!values.slug) throw new AdminInputError("Web address needs letters or numbers.");
        }
        if (columns.updatedAt) values.updatedAt = new Date();
        if (Object.keys(values).length === 0) throw new AdminInputError("Nothing to update.");
        const updated = (await db.update(table).set(values as never).where(byId(id)).returning()) as unknown[];
        if (!updated[0]) throw new AdminInputError("Not found", 404);
        refreshSite();
        return NextResponse.json(updated[0]);
      } catch (error) {
        return errorResponse(scope, error);
      }
    },
    async DELETE(_request: Request, { params }: Ctx) {
      try {
        await requireAdmin();
        const id = parseId((await params).id);
        const deleted = (await db.delete(table).where(byId(id)).returning()) as unknown[];
        if (!deleted[0]) throw new AdminInputError("Not found", 404);
        refreshSite();
        return NextResponse.json({ success: true });
      } catch (error) {
        return errorResponse(scope, error);
      }
    },
  };
}
