import { getSqlClient } from "@/lib/db/client";

type PrayerRequestRow = {
  id: number;
  display_name: string | null;
  is_anonymous: boolean;
  request_text: string;
  status: string;
  reviewed_at: string | null;
  created_at: string;
};

export type PrayerRequest = {
  id: number;
  displayName: string | null;
  isAnonymous: boolean;
  requestText: string;
  status: "open" | "answered" | "archived";
  reviewedAt: string | null;
  createdAt: string;
};

type CreatePrayerRequestInput = {
  memberId: string;
  displayName: string | null;
  isAnonymous: boolean;
  requestText: string;
};

export type PublishPrayerRequestResult = "published" | "request_not_found";

function isPrayerStatus(value: string): value is PrayerRequest["status"] {
  return value === "open" || value === "answered" || value === "archived";
}

function mapPrayerRequestRow(row: PrayerRequestRow): PrayerRequest | null {
  if (!isPrayerStatus(row.status)) {
    return null;
  }

  return {
    id: row.id,
    displayName: row.display_name,
    isAnonymous: row.is_anonymous,
    requestText: row.request_text,
    status: row.status,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  };
}

export async function createPrayerRequest(input: CreatePrayerRequestInput) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<PrayerRequestRow[]>`
    insert into prayer_requests (
      member_id,
      display_name,
      is_anonymous,
      request_text,
      status
    )
    values (
      ${input.memberId},
      ${input.displayName},
      ${input.isAnonymous},
      ${input.requestText},
      'open'
    )
    returning
      id,
      display_name,
      is_anonymous,
      request_text,
      status,
      reviewed_at,
      created_at
  `;

  const mapped = mapPrayerRequestRow(rows[0]);
  if (!mapped) {
    throw new Error("PRAYER_REQUEST_CREATE_FAILED");
  }

  return mapped;
}

export async function listPrayerRequestsForMembers(limit = 50) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<PrayerRequestRow[]>`
    select
      id,
      display_name,
      is_anonymous,
      request_text,
      status,
      reviewed_at,
      created_at
    from prayer_requests
    order by created_at desc
    limit ${Math.max(1, Math.min(limit, 200))}
  `;

  return rows
    .map(mapPrayerRequestRow)
    .filter((row): row is PrayerRequest => row !== null);
}

export async function listPendingPrayerRequestsForAdmin(limit = 100) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<PrayerRequestRow[]>`
    select
      id,
      display_name,
      is_anonymous,
      request_text,
      status,
      reviewed_at,
      created_at
    from prayer_requests
    where reviewed_at is null
    order by created_at asc
    limit ${Math.max(1, Math.min(limit, 300))}
  `;

  return rows
    .map(mapPrayerRequestRow)
    .filter((row): row is PrayerRequest => row !== null);
}

export async function markPrayerRequestReviewed(input: {
  prayerRequestId: number;
  reviewerMemberId: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<{ id: number }[]>`
    update prayer_requests
    set
      reviewed_by = ${input.reviewerMemberId},
      reviewed_at = now()
    where id = ${input.prayerRequestId}
      and reviewed_at is null
    returning id
  `;

  return rows.length > 0;
}

export async function publishPrayerRequestToPrayerPost(input: {
  prayerRequestId: number;
  publisherMemberId: string;
}): Promise<PublishPrayerRequestResult> {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const requestRows = await sql<
    {
      id: number;
      display_name: string | null;
      is_anonymous: boolean;
      request_text: string;
    }[]
  >`
    select
      id,
      display_name,
      is_anonymous,
      request_text
    from prayer_requests
    where id = ${input.prayerRequestId}
    limit 1
  `;

  const request = requestRows[0];
  if (!request) {
    return "request_not_found";
  }

  const title = request.is_anonymous
    ? "Prayer Request (Anonymous)"
    : `Prayer Request: ${request.display_name ?? "Brother in Christ"}`;

  await sql`
    insert into prayer_circle_posts (
      created_by,
      title,
      body,
      published_at
    )
    values (
      ${input.publisherMemberId},
      ${title},
      ${request.request_text},
      now()
    )
  `;

  await sql`
    update prayer_requests
    set
      reviewed_by = ${input.publisherMemberId},
      reviewed_at = coalesce(reviewed_at, now())
    where id = ${input.prayerRequestId}
  `;

  return "published";
}
