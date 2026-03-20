import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

export const ministryEventCategories = [
  "podcast",
  "fellowship",
  "bbq",
  "fishing",
  "camping",
  "other",
] as const;

export type MinistryEventCategory = (typeof ministryEventCategories)[number];

export type MinistryEvent = {
  id: number;
  title: string;
  description: string | null;
  category: MinistryEventCategory;
  startsAt: string;
  endsAt: string | null;
  isPublic: boolean;
  createdAt: string;
};

type MinistryEventRow = {
  id: NumericValue;
  title: string;
  description: string | null;
  category: string;
  starts_at: string;
  ends_at: string | null;
  is_public: boolean;
  created_at: string;
};

type MinistryEventInsertRow = {
  id: NumericValue;
};

function toNumber(value: NumericValue) {
  if (typeof value === "number") {
    return value;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeLimit(limit: number, max: number) {
  return Math.max(1, Math.min(limit, max));
}

export function isMinistryEventCategory(value: string): value is MinistryEventCategory {
  return (ministryEventCategories as readonly string[]).includes(value);
}

function mapEventRow(row: MinistryEventRow): MinistryEvent | null {
  if (!isMinistryEventCategory(row.category)) {
    return null;
  }

  return {
    id: toNumber(row.id),
    title: row.title,
    description: row.description,
    category: row.category,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    isPublic: Boolean(row.is_public),
    createdAt: row.created_at,
  };
}

export async function createMinistryEvent(input: {
  title: string;
  description: string | null;
  category: MinistryEventCategory;
  startsAt: string;
  endsAt: string | null;
  isPublic: boolean;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<MinistryEventInsertRow[]>`
    insert into ministry_events (
      title,
      description,
      category,
      starts_at,
      ends_at,
      is_public
    )
    values (
      ${input.title},
      ${input.description},
      ${input.category},
      ${input.startsAt},
      ${input.endsAt},
      ${input.isPublic}
    )
    returning id
  `;

  return toNumber(rows[0].id);
}

export async function listCalendarEventsForMembers(limit = 300) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<MinistryEventRow[]>`
    select
      id,
      title,
      description,
      category,
      starts_at,
      ends_at,
      is_public,
      created_at
    from ministry_events
    where is_public = true
    order by starts_at asc, created_at asc
    limit ${normalizeLimit(limit, 600)}
  `;

  return rows.map(mapEventRow).filter((row): row is MinistryEvent => row !== null);
}

export async function listUpcomingEventsForMembers(limit = 80) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<MinistryEventRow[]>`
    select
      id,
      title,
      description,
      category,
      starts_at,
      ends_at,
      is_public,
      created_at
    from ministry_events
    where is_public = true
      and coalesce(ends_at, starts_at) >= now()
    order by starts_at asc, created_at asc
    limit ${normalizeLimit(limit, 200)}
  `;

  return rows.map(mapEventRow).filter((row): row is MinistryEvent => row !== null);
}

export async function listRecentEventsForAdmin(limit = 120) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<MinistryEventRow[]>`
    select
      id,
      title,
      description,
      category,
      starts_at,
      ends_at,
      is_public,
      created_at
    from ministry_events
    order by starts_at desc, created_at desc
    limit ${normalizeLimit(limit, 400)}
  `;

  return rows.map(mapEventRow).filter((row): row is MinistryEvent => row !== null);
}

