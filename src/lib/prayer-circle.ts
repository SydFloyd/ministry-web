import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

type PrayerCirclePostRow = {
  id: NumericValue;
  title: string;
  body: string;
  created_at: string;
  published_at: string;
  author_name: string | null;
  author_email: string | null;
  reaction_count: number;
  has_reacted: boolean;
};

type PrayerCirclePostInsertRow = {
  id: NumericValue;
};

export type PrayerCirclePost = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  publishedAt: string;
  authorName: string;
  reactionCount: number;
  hasReacted: boolean;
};

export type PrayerCircleReactionResult = "added" | "already_marked" | "post_not_found";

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

export async function createPrayerCirclePost(input: {
  title: string;
  body: string;
  createdBy: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<PrayerCirclePostInsertRow[]>`
    insert into prayer_circle_posts (
      created_by,
      title,
      body,
      published_at
    )
    values (
      ${input.createdBy},
      ${input.title},
      ${input.body},
      now()
    )
    returning id
  `;

  return toNumber(rows[0].id);
}

export async function markPrayerCircleReaction(input: {
  postId: number;
  memberId: string;
}): Promise<PrayerCircleReactionResult> {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const inserted = await sql<{ id: NumericValue }[]>`
    insert into prayer_circle_reactions (
      post_id,
      member_id
    )
    select
      ${input.postId},
      ${input.memberId}
    where exists (
      select 1
      from prayer_circle_posts
      where id = ${input.postId}
        and published_at is not null
    )
    on conflict (post_id, member_id)
    do nothing
    returning id
  `;

  if (inserted.length > 0) {
    return "added";
  }

  const postExists = await sql<{ id: NumericValue }[]>`
    select id
    from prayer_circle_posts
    where id = ${input.postId}
      and published_at is not null
    limit 1
  `;

  return postExists.length > 0 ? "already_marked" : "post_not_found";
}

export async function listPublishedPrayerCirclePosts(memberId: string, limit = 50) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<PrayerCirclePostRow[]>`
    select
      prayer_circle_posts.id,
      prayer_circle_posts.title,
      prayer_circle_posts.body,
      prayer_circle_posts.created_at,
      prayer_circle_posts.published_at,
      members.full_name as author_name,
      members.email as author_email,
      (
        select count(*)::int
        from prayer_circle_reactions
        where prayer_circle_reactions.post_id = prayer_circle_posts.id
      ) as reaction_count,
      exists (
        select 1
        from prayer_circle_reactions
        where prayer_circle_reactions.post_id = prayer_circle_posts.id
          and prayer_circle_reactions.member_id = ${memberId}
      ) as has_reacted
    from prayer_circle_posts
    left join members on members.id = prayer_circle_posts.created_by
    where prayer_circle_posts.published_at is not null
    order by prayer_circle_posts.published_at desc, prayer_circle_posts.created_at desc
    limit ${normalizeLimit(limit, 200)}
  `;

  return rows.map((row) => ({
    id: toNumber(row.id),
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    publishedAt: row.published_at,
    authorName: row.author_name ?? row.author_email ?? "Ministry Leadership",
    reactionCount: Number(row.reaction_count) || 0,
    hasReacted: Boolean(row.has_reacted),
  }));
}
