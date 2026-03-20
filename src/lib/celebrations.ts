import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

export const celebrationTypes = ["birthday", "anniversary"] as const;
export type CelebrationType = (typeof celebrationTypes)[number];

export type CelebrationSource = "admin-entry" | "member-profile";

export type CelebrationRecord = {
  id: number | null;
  displayName: string;
  celebrationType: CelebrationType;
  month: number;
  day: number;
  year: number | null;
  isPublic: boolean;
  source: CelebrationSource;
  nextOccurrence: string;
  daysUntil: number;
};

type CelebrationRow = {
  id: NumericValue;
  display_name: string;
  celebration_type: string;
  month: number;
  day: number;
  year: number | null;
  is_public: boolean;
  created_at: string;
};

type MemberBirthdayRow = {
  id: string;
  full_name: string | null;
  email: string;
  birth_date: string;
};

type CelebrationInsertRow = {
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

function isCelebrationType(value: string): value is CelebrationType {
  return (celebrationTypes as readonly string[]).includes(value);
}

function toUtcDate(year: number, month: number, day: number) {
  const clampedMonth = Math.min(12, Math.max(1, month));
  const maxDay = new Date(Date.UTC(year, clampedMonth, 0)).getUTCDate();
  const clampedDay = Math.min(Math.max(1, day), maxDay);
  return new Date(Date.UTC(year, clampedMonth - 1, clampedDay));
}

function getTodayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function computeUpcomingCelebration(month: number, day: number) {
  const today = getTodayUtcMidnight();
  const thisYear = today.getUTCFullYear();

  let candidate = toUtcDate(thisYear, month, day);
  if (candidate < today) {
    candidate = toUtcDate(thisYear + 1, month, day);
  }

  const millisPerDay = 24 * 60 * 60 * 1000;
  const daysUntil = Math.floor((candidate.getTime() - today.getTime()) / millisPerDay);

  return {
    nextOccurrence: candidate.toISOString(),
    daysUntil,
  };
}

export async function createCelebration(input: {
  displayName: string;
  celebrationType: CelebrationType;
  month: number;
  day: number;
  year: number | null;
  isPublic: boolean;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<CelebrationInsertRow[]>`
    insert into celebrations (
      display_name,
      celebration_type,
      month,
      day,
      year,
      is_public
    )
    values (
      ${input.displayName},
      ${input.celebrationType},
      ${input.month},
      ${input.day},
      ${input.year},
      ${input.isPublic}
    )
    returning id
  `;

  return toNumber(rows[0].id);
}

export async function listCelebrationsForMembers(limit = 240) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const celebrationRows = await sql<CelebrationRow[]>`
    select
      id,
      display_name,
      celebration_type,
      month,
      day,
      year,
      is_public,
      created_at
    from celebrations
    where is_public = true
    order by month asc, day asc, created_at desc
    limit ${normalizeLimit(limit * 2, 1500)}
  `;

  const memberBirthdayRows = await sql<MemberBirthdayRow[]>`
    select
      id,
      full_name,
      email,
      birth_date::text as birth_date
    from members
    where approval_status = 'approved'
      and birth_date is not null
    order by lower(coalesce(full_name, email)) asc
    limit ${normalizeLimit(limit * 2, 1500)}
  `;

  const combined: CelebrationRecord[] = [];

  for (const row of celebrationRows) {
    if (!isCelebrationType(row.celebration_type)) {
      continue;
    }

    const month = Number(row.month) || 1;
    const day = Number(row.day) || 1;
    const upcoming = computeUpcomingCelebration(month, day);

    combined.push({
      id: toNumber(row.id),
      displayName: row.display_name,
      celebrationType: row.celebration_type,
      month,
      day,
      year: row.year,
      isPublic: Boolean(row.is_public),
      source: "admin-entry",
      nextOccurrence: upcoming.nextOccurrence,
      daysUntil: upcoming.daysUntil,
    });
  }

  for (const row of memberBirthdayRows) {
    const parts = row.birth_date.split("-");
    if (parts.length !== 3) {
      continue;
    }

    const year = Number.parseInt(parts[0], 10);
    const month = Number.parseInt(parts[1], 10);
    const day = Number.parseInt(parts[2], 10);

    if (!Number.isFinite(month) || !Number.isFinite(day)) {
      continue;
    }

    const upcoming = computeUpcomingCelebration(month, day);

    combined.push({
      id: null,
      displayName: row.full_name ?? row.email,
      celebrationType: "birthday",
      month,
      day,
      year: Number.isFinite(year) ? year : null,
      isPublic: true,
      source: "member-profile",
      nextOccurrence: upcoming.nextOccurrence,
      daysUntil: upcoming.daysUntil,
    });
  }

  combined.sort((a, b) => {
    if (a.daysUntil !== b.daysUntil) {
      return a.daysUntil - b.daysUntil;
    }

    if (a.month !== b.month) {
      return a.month - b.month;
    }

    if (a.day !== b.day) {
      return a.day - b.day;
    }

    return a.displayName.localeCompare(b.displayName);
  });

  return combined.slice(0, normalizeLimit(limit, 800));
}

export async function listCelebrationsForMonth(month: number, limit = 240) {
  const normalizedMonth = Math.min(12, Math.max(1, month));
  const records = await listCelebrationsForMembers(limit * 3);

  if (!records) {
    return null;
  }

  return records
    .filter((record) => record.month === normalizedMonth)
    .slice(0, normalizeLimit(limit, 800));
}

export async function listRecentCelebrationsForAdmin(limit = 120) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<CelebrationRow[]>`
    select
      id,
      display_name,
      celebration_type,
      month,
      day,
      year,
      is_public,
      created_at
    from celebrations
    order by created_at desc
    limit ${normalizeLimit(limit, 300)}
  `;

  return rows
    .filter((row) => isCelebrationType(row.celebration_type))
    .map((row) => ({
      id: toNumber(row.id),
      displayName: row.display_name,
      celebrationType: row.celebration_type as CelebrationType,
      month: Number(row.month) || 1,
      day: Number(row.day) || 1,
      year: row.year,
      isPublic: Boolean(row.is_public),
      createdAt: row.created_at,
    }));
}

