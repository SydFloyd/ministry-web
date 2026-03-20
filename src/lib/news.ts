import { getSqlClient } from "@/lib/db/client";

type NewsRow = {
  id: number;
  title: string;
  summary: string | null;
  body: string;
  is_published: boolean;
  created_at: string;
  published_at: string | null;
};

export type NewsItem = {
  id: number;
  title: string;
  summary: string | null;
  body: string;
  isPublished: boolean;
  createdAt: string;
  publishedAt: string | null;
};

function mapNewsRow(row: NewsRow): NewsItem {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    body: row.body,
    isPublished: row.is_published,
    createdAt: row.created_at,
    publishedAt: row.published_at,
  };
}

export async function listPublishedNews(limit = 25) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<NewsRow[]>`
    select
      id,
      title,
      summary,
      body,
      is_published,
      created_at,
      published_at
    from news_items
    where is_published = true
    order by coalesce(published_at, created_at) desc
    limit ${Math.max(1, Math.min(limit, 100))}
  `;

  return rows.map(mapNewsRow);
}

export async function createNewsItem(input: {
  title: string;
  summary: string | null;
  body: string;
  createdBy: string;
  publishNow: boolean;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<NewsRow[]>`
    insert into news_items (
      title,
      summary,
      body,
      is_published,
      created_by,
      published_at
    )
    values (
      ${input.title},
      ${input.summary},
      ${input.body},
      ${input.publishNow},
      ${input.createdBy},
      ${input.publishNow ? new Date() : null}
    )
    returning
      id,
      title,
      summary,
      body,
      is_published,
      created_at,
      published_at
  `;

  return mapNewsRow(rows[0]);
}
