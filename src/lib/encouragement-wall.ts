import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

type EncouragementPostRow = {
  id: NumericValue;
  title: string;
  body: string;
  created_at: string;
  published_at: string | null;
  author_name: string | null;
  author_email: string | null;
};

type EncouragementCommentRow = {
  id: NumericValue;
  post_id: NumericValue;
  comment_text: string;
  created_at: string;
  member_name: string | null;
  member_email: string | null;
};

type EncouragementCommentCountRow = {
  post_id: NumericValue;
  comment_count: number;
};

type EncouragementPollOptionRow = {
  poll_id: NumericValue;
  post_id: NumericValue;
  question: string;
  option_id: NumericValue;
  label: string;
};

type EncouragementPollVoteCountRow = {
  option_id: NumericValue;
  vote_count: number;
};

type EncouragementMemberVoteRow = {
  poll_id: NumericValue;
  option_id: NumericValue;
};

type EncouragementPostInsertRow = {
  id: NumericValue;
};

type EncouragementPollInsertRow = {
  id: NumericValue;
};

export type EncouragementComment = {
  id: number;
  postId: number;
  commentText: string;
  createdAt: string;
  displayName: string;
};

export type EncouragementPollOption = {
  id: number;
  label: string;
  voteCount: number;
};

export type EncouragementPoll = {
  id: number;
  question: string;
  options: EncouragementPollOption[];
  totalVotes: number;
  memberVotedOptionId: number | null;
};

export type EncouragementPost = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  publishedAt: string | null;
  authorName: string;
  commentCount: number;
  comments: EncouragementComment[];
  poll: EncouragementPoll | null;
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

export async function createEncouragementPost(input: {
  title: string;
  body: string;
  createdBy: string;
  pollQuestion: string | null;
  pollOptions: string[];
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const postRows = await sql<EncouragementPostInsertRow[]>`
    insert into encouragement_posts (
      author_id,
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

  const postId = toNumber(postRows[0].id);

  if (input.pollQuestion && input.pollOptions.length >= 2) {
    const pollRows = await sql<EncouragementPollInsertRow[]>`
      insert into encouragement_polls (
        post_id,
        question
      )
      values (
        ${postId},
        ${input.pollQuestion}
      )
      returning id
    `;

    const pollId = toNumber(pollRows[0].id);

    for (const option of input.pollOptions) {
      await sql`
        insert into encouragement_poll_options (
          poll_id,
          label
        )
        values (
          ${pollId},
          ${option}
        )
      `;
    }
  }

  return postId;
}

export async function createEncouragementComment(input: {
  postId: number;
  memberId: string;
  commentText: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<{ id: NumericValue }[]>`
    insert into encouragement_comments (
      post_id,
      member_id,
      comment_text
    )
    select
      ${input.postId},
      ${input.memberId},
      ${input.commentText}
    where exists (
      select 1
      from encouragement_posts
      where id = ${input.postId}
        and published_at is not null
    )
    returning id
  `;

  return rows.length > 0;
}

export async function submitEncouragementPollVote(input: {
  pollId: number;
  optionId: number;
  memberId: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<{ id: NumericValue }[]>`
    insert into encouragement_poll_votes (
      poll_id,
      option_id,
      member_id
    )
    select
      ${input.pollId},
      ${input.optionId},
      ${input.memberId}
    where exists (
      select 1
      from encouragement_polls
      inner join encouragement_poll_options
        on encouragement_poll_options.poll_id = encouragement_polls.id
      inner join encouragement_posts
        on encouragement_posts.id = encouragement_polls.post_id
      where encouragement_polls.id = ${input.pollId}
        and encouragement_poll_options.id = ${input.optionId}
        and encouragement_posts.published_at is not null
    )
    on conflict (poll_id, member_id)
    do update set
      option_id = excluded.option_id,
      created_at = now()
    returning id
  `;

  return rows.length > 0;
}

export async function listPublishedEncouragementPosts(memberId: string, limit = 30) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const posts = await sql<EncouragementPostRow[]>`
    select
      encouragement_posts.id,
      encouragement_posts.title,
      encouragement_posts.body,
      encouragement_posts.created_at,
      encouragement_posts.published_at,
      members.full_name as author_name,
      members.email as author_email
    from encouragement_posts
    left join members on members.id = encouragement_posts.author_id
    where encouragement_posts.published_at is not null
    order by coalesce(encouragement_posts.published_at, encouragement_posts.created_at) desc
    limit ${normalizeLimit(limit, 200)}
  `;

  if (posts.length === 0) {
    return [];
  }

  const postIds = posts.map((post) => toNumber(post.id));

  const commentCountRows = await sql<EncouragementCommentCountRow[]>`
    select
      post_id,
      count(*)::int as comment_count
    from encouragement_comments
    where post_id = any(${postIds})
    group by post_id
  `;

  const commentRows = await sql<EncouragementCommentRow[]>`
    select
      encouragement_comments.id,
      encouragement_comments.post_id,
      encouragement_comments.comment_text,
      encouragement_comments.created_at,
      members.full_name as member_name,
      members.email as member_email
    from encouragement_comments
    left join members on members.id = encouragement_comments.member_id
    where encouragement_comments.post_id = any(${postIds})
    order by encouragement_comments.created_at asc
  `;

  const pollOptionRows = await sql<EncouragementPollOptionRow[]>`
    select
      encouragement_polls.id as poll_id,
      encouragement_polls.post_id,
      encouragement_polls.question,
      encouragement_poll_options.id as option_id,
      encouragement_poll_options.label
    from encouragement_polls
    inner join encouragement_poll_options
      on encouragement_poll_options.poll_id = encouragement_polls.id
    where encouragement_polls.post_id = any(${postIds})
    order by encouragement_polls.post_id asc, encouragement_poll_options.id asc
  `;

  const pollIds = Array.from(
    new Set(pollOptionRows.map((row) => toNumber(row.poll_id))),
  );

  const voteCountRows =
    pollIds.length > 0
      ? await sql<EncouragementPollVoteCountRow[]>`
          select
            option_id,
            count(*)::int as vote_count
          from encouragement_poll_votes
          where poll_id = any(${pollIds})
          group by option_id
        `
      : [];

  const memberVoteRows =
    pollIds.length > 0
      ? await sql<EncouragementMemberVoteRow[]>`
          select
            poll_id,
            option_id
          from encouragement_poll_votes
          where poll_id = any(${pollIds})
            and member_id = ${memberId}
        `
      : [];

  const commentCountByPost = new Map<number, number>();
  for (const row of commentCountRows) {
    commentCountByPost.set(toNumber(row.post_id), Number(row.comment_count) || 0);
  }

  const commentsByPost = new Map<number, EncouragementComment[]>();
  for (const row of commentRows) {
    const postId = toNumber(row.post_id);
    const current = commentsByPost.get(postId) ?? [];
    current.push({
      id: toNumber(row.id),
      postId,
      commentText: row.comment_text,
      createdAt: row.created_at,
      displayName: row.member_name ?? row.member_email ?? "Brother in Christ",
    });
    commentsByPost.set(postId, current);
  }

  const voteCountByOption = new Map<number, number>();
  for (const row of voteCountRows) {
    voteCountByOption.set(toNumber(row.option_id), Number(row.vote_count) || 0);
  }

  const memberVoteByPoll = new Map<number, number>();
  for (const row of memberVoteRows) {
    memberVoteByPoll.set(toNumber(row.poll_id), toNumber(row.option_id));
  }

  const pollByPost = new Map<number, EncouragementPoll>();
  for (const row of pollOptionRows) {
    const postId = toNumber(row.post_id);
    const pollId = toNumber(row.poll_id);
    const optionId = toNumber(row.option_id);
    const optionVoteCount = voteCountByOption.get(optionId) ?? 0;

    const existingPoll = pollByPost.get(postId);
    if (existingPoll && existingPoll.id !== pollId) {
      continue;
    }

    const poll =
      existingPoll ??
      ({
        id: pollId,
        question: row.question,
        options: [],
        totalVotes: 0,
        memberVotedOptionId: memberVoteByPoll.get(pollId) ?? null,
      } satisfies EncouragementPoll);

    poll.options.push({
      id: optionId,
      label: row.label,
      voteCount: optionVoteCount,
    });
    poll.totalVotes += optionVoteCount;
    pollByPost.set(postId, poll);
  }

  return posts.map((row) => {
    const id = toNumber(row.id);
    const comments = commentsByPost.get(id) ?? [];

    return {
      id,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
      publishedAt: row.published_at,
      authorName: row.author_name ?? row.author_email ?? "Ministry Leadership",
      commentCount: commentCountByPost.get(id) ?? comments.length,
      comments,
      poll: pollByPost.get(id) ?? null,
    } satisfies EncouragementPost;
  });
}
