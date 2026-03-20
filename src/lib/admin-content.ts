import { getSqlClient } from "@/lib/db/client";
import { isTriviaAnswerType, type TriviaAnswerType } from "@/lib/bible-trivia";

type NumericValue = number | string;

export const adminDeletableContentTypes = [
  "news",
  "prayer-requests",
  "prayer-circle",
  "praise",
  "encouragement-wall",
  "events",
  "birthdays-anniversaries",
  "bible-trivia",
] as const;

export type AdminDeletableContentType = (typeof adminDeletableContentTypes)[number];

export type AdminDeletePreview = {
  contentType: AdminDeletableContentType;
  itemId: number;
  label: string;
  title: string;
  summary: string | null;
};

export type AdminPrayerRequestStatus = "open" | "answered" | "archived";

export type AdminEditContentData =
  | {
      contentType: "news";
      itemId: number;
      title: string;
      summary: string | null;
      body: string;
      isPublished: boolean;
    }
  | {
      contentType: "prayer-requests";
      itemId: number;
      displayName: string | null;
      isAnonymous: boolean;
      requestText: string;
      status: AdminPrayerRequestStatus;
    }
  | {
      contentType: "prayer-circle";
      itemId: number;
      title: string;
      body: string;
    }
  | {
      contentType: "praise";
      itemId: number;
      title: string;
      body: string;
    }
  | {
      contentType: "encouragement-wall";
      itemId: number;
      title: string;
      body: string;
      pollQuestion: string | null;
      pollOptions: string[];
      pollVoteCount: number;
    }
  | {
      contentType: "events";
      itemId: number;
      title: string;
      description: string | null;
      category: string;
      startsAt: string;
      endsAt: string | null;
      isPublic: boolean;
    }
  | {
      contentType: "birthdays-anniversaries";
      itemId: number;
      displayName: string;
      celebrationType: "birthday" | "anniversary";
      month: number;
      day: number;
      year: number | null;
      isPublic: boolean;
    }
  | {
      contentType: "bible-trivia";
      itemId: number;
      title: string;
      summary: string | null;
      questions: AdminEditTriviaQuestion[];
      submissionsCount: number;
    };

export type AdminEditTriviaQuestion = {
  position: number;
  answerType: TriviaAnswerType;
  prompt: string;
  acceptedAnswers: string[];
};

export type AdminUpdateTriviaQuestion = {
  answerType: TriviaAnswerType;
  prompt: string;
  acceptedAnswers: string[];
};

export type AdminUpdateContentInput =
  | {
      contentType: "news";
      itemId: number;
      title: string;
      summary: string | null;
      body: string;
      isPublished: boolean;
    }
  | {
      contentType: "prayer-requests";
      itemId: number;
      displayName: string | null;
      isAnonymous: boolean;
      requestText: string;
      status: AdminPrayerRequestStatus;
    }
  | {
      contentType: "prayer-circle";
      itemId: number;
      title: string;
      body: string;
    }
  | {
      contentType: "praise";
      itemId: number;
      title: string;
      body: string;
    }
  | {
      contentType: "encouragement-wall";
      itemId: number;
      title: string;
      body: string;
      pollQuestion: string | null;
      pollOptions: string[];
    }
  | {
      contentType: "events";
      itemId: number;
      title: string;
      description: string | null;
      category: string;
      startsAt: string;
      endsAt: string | null;
      isPublic: boolean;
    }
  | {
      contentType: "birthdays-anniversaries";
      itemId: number;
      displayName: string;
      celebrationType: "birthday" | "anniversary";
      month: number;
      day: number;
      year: number | null;
      isPublic: boolean;
    }
  | {
      contentType: "bible-trivia";
      itemId: number;
      title: string;
      summary: string | null;
      questions: AdminUpdateTriviaQuestion[];
    };

function toNumber(value: NumericValue) {
  if (typeof value === "number") {
    return value;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function previewSnippet(value: string | null, maxLength = 220) {
  if (!value) {
    return null;
  }

  const compact = value.replace(/\s+/g, " ").trim();
  if (!compact) {
    return null;
  }

  if (compact.length <= maxLength) {
    return compact;
  }

  return `${compact.slice(0, maxLength - 1)}...`;
}

function isAdminPrayerRequestStatus(value: string): value is AdminPrayerRequestStatus {
  return value === "open" || value === "answered" || value === "archived";
}

function parseJsonStringArray(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0);
      }
    } catch {
      return [];
    }
  }

  return [];
}

export function isAdminDeletableContentType(value: string): value is AdminDeletableContentType {
  return (adminDeletableContentTypes as readonly string[]).includes(value);
}

export function getAdminDeletableContentLabel(contentType: AdminDeletableContentType) {
  switch (contentType) {
    case "news":
      return "News Item";
    case "prayer-requests":
      return "Prayer Request";
    case "prayer-circle":
      return "Prayer Circle Post";
    case "praise":
      return "Praise Post";
    case "encouragement-wall":
      return "Encouragement Wall Post";
    case "events":
      return "Event";
    case "birthdays-anniversaries":
      return "Celebration Entry";
    case "bible-trivia":
      return "Bible Trivia Post";
    default:
      return "Content Item";
  }
}

export function resolveInternalAppPath(candidate: string | null | undefined, fallback: string) {
  const value = (candidate ?? "").trim();
  if (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/api") &&
    !value.startsWith("/_next")
  ) {
    return value;
  }

  return fallback;
}

export function getAdminDeleteHref(input: {
  contentType: AdminDeletableContentType;
  itemId: number;
  returnTo: string;
}) {
  const params = new URLSearchParams();
  params.set("returnTo", resolveInternalAppPath(input.returnTo, "/admin"));
  return `/admin/delete/${input.contentType}/${input.itemId}?${params.toString()}`;
}

export function getAdminEditHref(input: {
  contentType: AdminDeletableContentType;
  itemId: number;
  returnTo: string;
}) {
  const params = new URLSearchParams();
  params.set("returnTo", resolveInternalAppPath(input.returnTo, "/admin"));
  return `/admin/edit/${input.contentType}/${input.itemId}?${params.toString()}`;
}

export async function getAdminDeletePreview(
  contentType: AdminDeletableContentType,
  itemId: number,
): Promise<AdminDeletePreview | null> {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  if (contentType === "news") {
    const rows = await sql<
      { id: NumericValue; title: string; summary: string | null; body: string }[]
    >`
      select
        id,
        title,
        summary,
        body
      from news_items
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: row.title,
      summary: previewSnippet(row.summary ?? row.body),
    };
  }

  if (contentType === "prayer-requests") {
    const rows = await sql<
      {
        id: NumericValue;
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
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: row.is_anonymous
        ? "Anonymous Prayer Request"
        : `Prayer Request: ${row.display_name ?? "Brother in Christ"}`,
      summary: previewSnippet(row.request_text),
    };
  }

  if (contentType === "prayer-circle") {
    const rows = await sql<{ id: NumericValue; title: string; body: string }[]>`
      select
        id,
        title,
        body
      from prayer_circle_posts
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: row.title,
      summary: previewSnippet(row.body),
    };
  }

  if (contentType === "praise") {
    const rows = await sql<{ id: NumericValue; title: string; body: string }[]>`
      select
        id,
        title,
        body
      from praise_posts
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: row.title,
      summary: previewSnippet(row.body),
    };
  }

  if (contentType === "encouragement-wall") {
    const rows = await sql<{ id: NumericValue; title: string; body: string }[]>`
      select
        id,
        title,
        body
      from encouragement_posts
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: row.title,
      summary: previewSnippet(row.body),
    };
  }

  if (contentType === "events") {
    const rows = await sql<
      {
        id: NumericValue;
        title: string;
        description: string | null;
        category: string;
      }[]
    >`
      select
        id,
        title,
        description,
        category
      from ministry_events
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: row.title,
      summary: previewSnippet(row.description) ?? `Category: ${row.category}`,
    };
  }

  if (contentType === "birthdays-anniversaries") {
    const rows = await sql<
      {
        id: NumericValue;
        display_name: string;
        celebration_type: string;
        month: number;
        day: number;
      }[]
    >`
      select
        id,
        display_name,
        celebration_type,
        month,
        day
      from celebrations
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    const typeLabel = row.celebration_type === "anniversary" ? "Anniversary" : "Birthday";

    return {
      contentType,
      itemId: toNumber(row.id),
      label: getAdminDeletableContentLabel(contentType),
      title: `${row.display_name} (${typeLabel})`,
      summary: `${row.month}/${row.day}`,
    };
  }

  const rows = await sql<{ id: NumericValue; title: string; summary: string | null }[]>`
    select
      id,
      title,
      summary
    from trivia_posts
    where id = ${itemId}
    limit 1
  `;

  const row = rows[0];
  if (!row) {
    return null;
  }

  return {
    contentType,
    itemId: toNumber(row.id),
    label: getAdminDeletableContentLabel(contentType),
    title: row.title,
    summary: previewSnippet(row.summary),
  };
}

export async function getAdminEditContentData(
  contentType: AdminDeletableContentType,
  itemId: number,
): Promise<AdminEditContentData | null> {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  if (contentType === "news") {
    const rows = await sql<
      {
        id: NumericValue;
        title: string;
        summary: string | null;
        body: string;
        is_published: boolean;
      }[]
    >`
      select
        id,
        title,
        summary,
        body,
        is_published
      from news_items
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      title: row.title,
      summary: row.summary,
      body: row.body,
      isPublished: Boolean(row.is_published),
    };
  }

  if (contentType === "prayer-requests") {
    const rows = await sql<
      {
        id: NumericValue;
        display_name: string | null;
        is_anonymous: boolean;
        request_text: string;
        status: string;
      }[]
    >`
      select
        id,
        display_name,
        is_anonymous,
        request_text,
        status
      from prayer_requests
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row || !isAdminPrayerRequestStatus(row.status)) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      displayName: row.display_name,
      isAnonymous: Boolean(row.is_anonymous),
      requestText: row.request_text,
      status: row.status,
    };
  }

  if (contentType === "prayer-circle") {
    const rows = await sql<{ id: NumericValue; title: string; body: string }[]>`
      select
        id,
        title,
        body
      from prayer_circle_posts
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      title: row.title,
      body: row.body,
    };
  }

  if (contentType === "praise") {
    const rows = await sql<{ id: NumericValue; title: string; body: string }[]>`
      select
        id,
        title,
        body
      from praise_posts
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      title: row.title,
      body: row.body,
    };
  }

  if (contentType === "encouragement-wall") {
    const rows = await sql<{ id: NumericValue; title: string; body: string }[]>`
      select
        id,
        title,
        body
      from encouragement_posts
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    const pollRows = await sql<{ id: NumericValue; question: string }[]>`
      select
        id,
        question
      from encouragement_polls
      where post_id = ${itemId}
      limit 1
    `;

    const poll = pollRows[0];
    if (!poll) {
      return {
        contentType,
        itemId: toNumber(row.id),
        title: row.title,
        body: row.body,
        pollQuestion: null,
        pollOptions: [],
        pollVoteCount: 0,
      };
    }

    const pollId = toNumber(poll.id);

    const optionRows = await sql<{ label: string }[]>`
      select
        label
      from encouragement_poll_options
      where poll_id = ${pollId}
      order by id asc
    `;

    const voteRows = await sql<{ count: number }[]>`
      select count(*)::int as count
      from encouragement_poll_votes
      where poll_id = ${pollId}
    `;

    return {
      contentType,
      itemId: toNumber(row.id),
      title: row.title,
      body: row.body,
      pollQuestion: poll.question,
      pollOptions: optionRows.map((option) => option.label),
      pollVoteCount: Number(voteRows[0]?.count ?? 0),
    };
  }

  if (contentType === "events") {
    const rows = await sql<
      {
        id: NumericValue;
        title: string;
        description: string | null;
        category: string;
        starts_at: string;
        ends_at: string | null;
        is_public: boolean;
      }[]
    >`
      select
        id,
        title,
        description,
        category,
        starts_at,
        ends_at,
        is_public
      from ministry_events
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      title: row.title,
      description: row.description,
      category: row.category,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      isPublic: Boolean(row.is_public),
    };
  }

  if (contentType === "birthdays-anniversaries") {
    const rows = await sql<
      {
        id: NumericValue;
        display_name: string;
        celebration_type: string;
        month: number;
        day: number;
        year: number | null;
        is_public: boolean;
      }[]
    >`
      select
        id,
        display_name,
        celebration_type,
        month,
        day,
        year,
        is_public
      from celebrations
      where id = ${itemId}
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    if (row.celebration_type !== "birthday" && row.celebration_type !== "anniversary") {
      return null;
    }

    return {
      contentType,
      itemId: toNumber(row.id),
      displayName: row.display_name,
      celebrationType: row.celebration_type,
      month: Number(row.month) || 1,
      day: Number(row.day) || 1,
      year: row.year,
      isPublic: Boolean(row.is_public),
    };
  }

  const postRows = await sql<
    {
      id: NumericValue;
      title: string;
      summary: string | null;
    }[]
  >`
    select
      id,
      title,
      summary
    from trivia_posts
    where id = ${itemId}
    limit 1
  `;

  const post = postRows[0];
  if (!post) {
    return null;
  }

  const questionRows = await sql<
    {
      position: number;
      answer_type: string;
      prompt: string;
      accepted_answers: unknown;
    }[]
  >`
    select
      position,
      answer_type,
      prompt,
      accepted_answers
    from trivia_post_questions
    where post_id = ${itemId}
    order by position asc, id asc
  `;

  const submissionRows = await sql<{ count: number }[]>`
    select count(*)::int as count
    from trivia_post_submissions
    where post_id = ${itemId}
  `;

  const questions: AdminEditTriviaQuestion[] = questionRows.map((row, index) => ({
    position: Number(row.position) || index + 1,
    answerType: isTriviaAnswerType(row.answer_type) ? row.answer_type : "text",
    prompt: row.prompt,
    acceptedAnswers: parseJsonStringArray(row.accepted_answers),
  }));

  return {
    contentType,
    itemId: toNumber(post.id),
    title: post.title,
    summary: post.summary,
    questions,
    submissionsCount: Number(submissionRows[0]?.count ?? 0),
  };
}

export async function deleteAdminContentByType(
  contentType: AdminDeletableContentType,
  itemId: number,
) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  if (contentType === "news") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from news_items
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  if (contentType === "prayer-requests") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from prayer_requests
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  if (contentType === "prayer-circle") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from prayer_circle_posts
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  if (contentType === "praise") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from praise_posts
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  if (contentType === "encouragement-wall") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from encouragement_posts
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  if (contentType === "events") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from ministry_events
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  if (contentType === "birthdays-anniversaries") {
    const rows = await sql<{ id: NumericValue }[]>`
      delete from celebrations
      where id = ${itemId}
      returning id
    `;
    return rows.length > 0;
  }

  const rows = await sql<{ id: NumericValue }[]>`
    delete from trivia_posts
    where id = ${itemId}
    returning id
  `;

  return rows.length > 0;
}

export async function updateAdminContentByType(input: AdminUpdateContentInput) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  if (input.contentType === "news") {
    const rows = input.isPublished
      ? await sql<{ id: NumericValue }[]>`
          update news_items
          set
            title = ${input.title},
            summary = ${input.summary},
            body = ${input.body},
            is_published = true,
            published_at = coalesce(published_at, now()),
            updated_at = now()
          where id = ${input.itemId}
          returning id
        `
      : await sql<{ id: NumericValue }[]>`
          update news_items
          set
            title = ${input.title},
            summary = ${input.summary},
            body = ${input.body},
            is_published = false,
            published_at = null,
            updated_at = now()
          where id = ${input.itemId}
          returning id
        `;

    return rows.length > 0;
  }

  if (input.contentType === "prayer-requests") {
    const rows = await sql<{ id: NumericValue }[]>`
      update prayer_requests
      set
        display_name = ${input.displayName},
        is_anonymous = ${input.isAnonymous},
        request_text = ${input.requestText},
        status = ${input.status}
      where id = ${input.itemId}
      returning id
    `;

    return rows.length > 0;
  }

  if (input.contentType === "prayer-circle") {
    const rows = await sql<{ id: NumericValue }[]>`
      update prayer_circle_posts
      set
        title = ${input.title},
        body = ${input.body}
      where id = ${input.itemId}
      returning id
    `;

    return rows.length > 0;
  }

  if (input.contentType === "praise") {
    const rows = await sql<{ id: NumericValue }[]>`
      update praise_posts
      set
        title = ${input.title},
        body = ${input.body}
      where id = ${input.itemId}
      returning id
    `;

    return rows.length > 0;
  }

  if (input.contentType === "encouragement-wall") {
    const postRows = await sql<{ id: NumericValue }[]>`
      update encouragement_posts
      set
        title = ${input.title},
        body = ${input.body}
      where id = ${input.itemId}
      returning id
    `;

    if (postRows.length === 0) {
      return false;
    }

    if (!input.pollQuestion || input.pollOptions.length < 2) {
      await sql`
        delete from encouragement_polls
        where post_id = ${input.itemId}
      `;

      return true;
    }

    const pollRows = await sql<{ id: NumericValue }[]>`
      select id
      from encouragement_polls
      where post_id = ${input.itemId}
      limit 1
    `;

    if (pollRows.length === 0) {
      const createdPollRows = await sql<{ id: NumericValue }[]>`
        insert into encouragement_polls (
          post_id,
          question
        )
        values (
          ${input.itemId},
          ${input.pollQuestion}
        )
        returning id
      `;

      const pollId = toNumber(createdPollRows[0].id);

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

      return true;
    }

    const pollId = toNumber(pollRows[0].id);

    await sql`
      update encouragement_polls
      set question = ${input.pollQuestion}
      where id = ${pollId}
    `;

    await sql`
      delete from encouragement_poll_votes
      where poll_id = ${pollId}
    `;

    await sql`
      delete from encouragement_poll_options
      where poll_id = ${pollId}
    `;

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

    return true;
  }

  if (input.contentType === "events") {
    const rows = await sql<{ id: NumericValue }[]>`
      update ministry_events
      set
        title = ${input.title},
        description = ${input.description},
        category = ${input.category},
        starts_at = ${input.startsAt},
        ends_at = ${input.endsAt},
        is_public = ${input.isPublic}
      where id = ${input.itemId}
      returning id
    `;

    return rows.length > 0;
  }

  if (input.contentType === "birthdays-anniversaries") {
    const rows = await sql<{ id: NumericValue }[]>`
      update celebrations
      set
        display_name = ${input.displayName},
        celebration_type = ${input.celebrationType},
        month = ${input.month},
        day = ${input.day},
        year = ${input.year},
        is_public = ${input.isPublic}
      where id = ${input.itemId}
      returning id
    `;

    return rows.length > 0;
  }

  const postRows = await sql<{ id: NumericValue }[]>`
    update trivia_posts
    set
      title = ${input.title},
      summary = ${input.summary}
    where id = ${input.itemId}
    returning id
  `;

  if (postRows.length === 0) {
    return false;
  }

  await sql`
    delete from trivia_post_submissions
    where post_id = ${input.itemId}
  `;

  await sql`
    delete from trivia_post_questions
    where post_id = ${input.itemId}
  `;

  for (let index = 0; index < input.questions.length; index += 1) {
    const question = input.questions[index];
    await sql`
      insert into trivia_post_questions (
        post_id,
        position,
        answer_type,
        prompt,
        accepted_answers
      )
      values (
        ${input.itemId},
        ${index + 1},
        ${question.answerType},
        ${question.prompt},
        ${JSON.stringify(question.acceptedAnswers)}::jsonb
      )
    `;
  }

  return true;
}
