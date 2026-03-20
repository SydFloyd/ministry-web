import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

type PraisePostRow = {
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

type PraisePostInsertRow = {
  id: NumericValue;
};

export type PraisePost = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  publishedAt: string;
  authorName: string;
  reactionCount: number;
  hasReacted: boolean;
};

export type PraiseReactionResult = "added" | "removed" | "post_not_found";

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

export async function createPraisePost(input: {
  title: string;
  body: string;
  createdBy: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<PraisePostInsertRow[]>`
    insert into praise_posts (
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

export async function togglePraiseReaction(input: {
  postId: number;
  memberId: string;
}): Promise<PraiseReactionResult> {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const postExists = await sql<{ id: NumericValue }[]>`
    select id
    from praise_posts
    where id = ${input.postId}
      and published_at is not null
    limit 1
  `;

  if (postExists.length === 0) {
    return "post_not_found";
  }

  const deleted = await sql<{ id: NumericValue }[]>`
    delete from praise_reactions
    where post_id = ${input.postId}
      and member_id = ${input.memberId}
    returning id
  `;

  if (deleted.length > 0) {
    return "removed";
  }

  await sql`
    insert into praise_reactions (
      post_id,
      member_id
    )
    values (
      ${input.postId},
      ${input.memberId}
    )
    on conflict (post_id, member_id)
    do nothing
  `;

  return "added";
}

export async function listPublishedPraisePosts(memberId: string, limit = 50) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<PraisePostRow[]>`
    select
      praise_posts.id,
      praise_posts.title,
      praise_posts.body,
      praise_posts.created_at,
      praise_posts.published_at,
      members.full_name as author_name,
      members.email as author_email,
      (
        select count(*)::int
        from praise_reactions
        where praise_reactions.post_id = praise_posts.id
      ) as reaction_count,
      exists (
        select 1
        from praise_reactions
        where praise_reactions.post_id = praise_posts.id
          and praise_reactions.member_id = ${memberId}
      ) as has_reacted
    from praise_posts
    left join members on members.id = praise_posts.created_by
    where praise_posts.published_at is not null
    order by praise_posts.published_at desc, praise_posts.created_at desc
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
