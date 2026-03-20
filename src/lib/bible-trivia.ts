import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

export type TriviaAnswerType = "text" | "number" | "book";

export const triviaAnswerTypes = ["text", "number", "book"] as const;

export const BIBLE_BOOK_NAMES = [
  "Genesis",
  "Exodus",
  "Leviticus",
  "Numbers",
  "Deuteronomy",
  "Joshua",
  "Judges",
  "Ruth",
  "1 Samuel",
  "2 Samuel",
  "1 Kings",
  "2 Kings",
  "1 Chronicles",
  "2 Chronicles",
  "Ezra",
  "Nehemiah",
  "Esther",
  "Job",
  "Psalms",
  "Proverbs",
  "Ecclesiastes",
  "Song of Solomon",
  "Isaiah",
  "Jeremiah",
  "Lamentations",
  "Ezekiel",
  "Daniel",
  "Hosea",
  "Joel",
  "Amos",
  "Obadiah",
  "Jonah",
  "Micah",
  "Nahum",
  "Habakkuk",
  "Zephaniah",
  "Haggai",
  "Zechariah",
  "Malachi",
  "Matthew",
  "Mark",
  "Luke",
  "John",
  "Acts",
  "Romans",
  "1 Corinthians",
  "2 Corinthians",
  "Galatians",
  "Ephesians",
  "Philippians",
  "Colossians",
  "1 Thessalonians",
  "2 Thessalonians",
  "1 Timothy",
  "2 Timothy",
  "Titus",
  "Philemon",
  "Hebrews",
  "James",
  "1 Peter",
  "2 Peter",
  "1 John",
  "2 John",
  "3 John",
  "Jude",
  "Revelation",
] as const;

type BibleBookName = (typeof BIBLE_BOOK_NAMES)[number];

type TriviaPostRow = {
  id: NumericValue;
  title: string;
  summary: string | null;
  created_at: string;
  published_at: string;
};

type TriviaQuestionRow = {
  id: NumericValue;
  post_id: NumericValue;
  position: number;
  answer_type: string;
  prompt: string;
  accepted_answers: unknown;
};

type TriviaSubmissionRow = {
  id: NumericValue;
  score: number;
  total_questions: number;
  created_at: string;
};

type TriviaSubmissionAnswerRow = {
  question_id: NumericValue;
  answer_text: string;
  is_correct: boolean;
};

type TriviaQuestionStatsRow = {
  question_id: NumericValue;
  answered_count: number;
  correct_count: number;
};

type TriviaPostInsertRow = {
  id: NumericValue;
};

type TriviaSubmissionInsertRow = {
  id: NumericValue;
};

export type TriviaQuestionInput = {
  prompt: string;
  answerType: TriviaAnswerType;
  acceptedAnswers: string[];
};

export type TriviaQuestionForMember = {
  id: number;
  position: number;
  answerType: TriviaAnswerType;
  prompt: string;
  memberAnswer: string | null;
  memberIsCorrect: boolean | null;
  answeredCount: number;
  correctCount: number;
  successRate: number;
};

export type TriviaPostForMember = {
  id: number;
  title: string;
  summary: string | null;
  publishedAt: string;
};

export type TriviaSubmissionForMember = {
  score: number;
  totalQuestions: number;
  createdAt: string;
};

export type ActiveTriviaForMember = {
  post: TriviaPostForMember | null;
  questions: TriviaQuestionForMember[];
  totalParticipants: number;
  memberSubmission: TriviaSubmissionForMember | null;
};

export type SubmitTriviaResult =
  | {
      status: "submitted";
      score: number;
      totalQuestions: number;
    }
  | {
      status: "already_submitted";
    }
  | {
      status: "post_not_found";
    }
  | {
      status: "missing_answers";
    };

const NUMERIC_ANSWER_PATTERN = /^-?\d+(\.\d+)?$/;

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

function clampPercentage(value: number) {
  if (value < 0) {
    return 0;
  }

  if (value > 100) {
    return 100;
  }

  return value;
}

function levenshteinDistance(a: string, b: string) {
  if (a === b) {
    return 0;
  }

  if (a.length === 0) {
    return b.length;
  }

  if (b.length === 0) {
    return a.length;
  }

  const previous = new Array<number>(b.length + 1);
  const current = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    previous[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost,
      );
    }

    for (let j = 0; j <= b.length; j += 1) {
      previous[j] = current[j];
    }
  }

  return previous[b.length];
}

function computeSimilarity(a: string, b: string) {
  const maxLength = Math.max(a.length, b.length);
  if (maxLength === 0) {
    return 1;
  }

  const distance = levenshteinDistance(a, b);
  return 1 - distance / maxLength;
}

export function normalizeTriviaText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactTriviaText(value: string) {
  return value.replace(/\s+/g, "");
}

export function isTriviaAnswerType(value: string): value is TriviaAnswerType {
  return (triviaAnswerTypes as readonly string[]).includes(value);
}

function resolveTriviaAnswerType(value: string) {
  return isTriviaAnswerType(value) ? value : "text";
}

function createBibleBookAliasMap() {
  const aliasMap = new Map<string, BibleBookName>();

  function addAlias(alias: string, canonical: BibleBookName) {
    const key = normalizeTriviaText(alias);
    if (!key || aliasMap.has(key)) {
      return;
    }

    aliasMap.set(key, canonical);
  }

  const romanByNumber: Record<string, string> = {
    "1": "i",
    "2": "ii",
    "3": "iii",
  };

  const ordinalByNumber: Record<string, string> = {
    "1": "first",
    "2": "second",
    "3": "third",
  };

  for (const bookName of BIBLE_BOOK_NAMES) {
    addAlias(bookName, bookName);

    const numberedMatch = bookName.match(/^([1-3])\s+(.+)$/);
    if (!numberedMatch) {
      continue;
    }

    const [, numberPrefix, baseName] = numberedMatch;
    const romanPrefix = romanByNumber[numberPrefix];
    const ordinalPrefix = ordinalByNumber[numberPrefix];

    addAlias(`${numberPrefix}${baseName}`, bookName);
    addAlias(`${romanPrefix} ${baseName}`, bookName);
    addAlias(`${romanPrefix}${baseName}`, bookName);
    addAlias(`${ordinalPrefix} ${baseName}`, bookName);
  }

  const manualAliases: Array<[string, BibleBookName]> = [
    ["song of songs", "Song of Solomon"],
    ["canticles", "Song of Solomon"],
    ["psalm", "Psalms"],
    ["revelations", "Revelation"],
    ["phlm", "Philemon"],
  ];

  for (const [alias, canonical] of manualAliases) {
    addAlias(alias, canonical);
  }

  return aliasMap;
}

const bibleBookAliasMap = createBibleBookAliasMap();

const normalizedBibleBooks = BIBLE_BOOK_NAMES.map((name) => {
  const normalized = normalizeTriviaText(name);
  return {
    canonical: name,
    normalized,
    compact: compactTriviaText(normalized),
  };
});

export function normalizeBibleBookAnswer(value: string): string | null {
  const normalized = normalizeTriviaText(value);
  if (!normalized) {
    return null;
  }

  const direct = bibleBookAliasMap.get(normalized);
  if (direct) {
    return direct;
  }

  const candidateCompact = compactTriviaText(normalized);
  if (!candidateCompact) {
    return null;
  }

  let bestMatch: { bookName: BibleBookName; score: number; compact: string } | null = null;

  for (const option of normalizedBibleBooks) {
    const score = computeSimilarity(candidateCompact, option.compact);
    if (!bestMatch || score > bestMatch.score) {
      bestMatch = {
        bookName: option.canonical,
        score,
        compact: option.compact,
      };
    }
  }

  if (!bestMatch) {
    return null;
  }

  const threshold =
    candidateCompact.length <= 5 ? 0.9 : candidateCompact.length <= 9 ? 0.82 : 0.75;

  if (bestMatch.score < threshold) {
    return null;
  }

  if (candidateCompact[0] !== bestMatch.compact[0] && bestMatch.score < 0.9) {
    return null;
  }

  return bestMatch.bookName;
}

export function normalizeTriviaNumberAnswer(value: string): string | null {
  const normalized = value.trim().replace(/[,_\s]/g, "");
  if (!normalized || !NUMERIC_ANSWER_PATTERN.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Object.is(parsed, -0) ? "0" : parsed.toString();
}

function matchesAcceptedTextAnswer(candidate: string, accepted: string) {
  if (!candidate || !accepted) {
    return false;
  }

  if (candidate === accepted) {
    return true;
  }

  const candidateCompact = compactTriviaText(candidate);
  const acceptedCompact = compactTriviaText(accepted);

  if (candidateCompact === acceptedCompact) {
    return true;
  }

  if (
    candidate.length >= 6 &&
    accepted.length >= 6 &&
    (candidate.includes(accepted) || accepted.includes(candidate))
  ) {
    return true;
  }

  const maxLength = Math.max(candidateCompact.length, acceptedCompact.length);
  if (maxLength <= 4) {
    return false;
  }

  const similarity = computeSimilarity(candidateCompact, acceptedCompact);
  const threshold = maxLength <= 7 ? 0.84 : maxLength <= 12 ? 0.78 : 0.74;

  if (similarity < threshold) {
    return false;
  }

  if (candidateCompact[0] === acceptedCompact[0]) {
    return true;
  }

  return similarity >= 0.9;
}

export function isTriviaAnswerCorrect(
  candidateRaw: string,
  acceptedAnswersRaw: string[],
  answerType: TriviaAnswerType = "text",
) {
  if (answerType === "number") {
    const candidateValue = normalizeTriviaNumberAnswer(candidateRaw);
    if (!candidateValue) {
      return false;
    }

    const acceptedNumbers = acceptedAnswersRaw
      .map((value) => normalizeTriviaNumberAnswer(value))
      .filter((value): value is string => value !== null);

    return acceptedNumbers.includes(candidateValue);
  }

  if (answerType === "book") {
    const candidateBook = normalizeBibleBookAnswer(candidateRaw);
    if (!candidateBook) {
      return false;
    }

    const acceptedBooks = acceptedAnswersRaw
      .map((value) => normalizeBibleBookAnswer(value))
      .filter((value): value is string => value !== null);

    return acceptedBooks.includes(candidateBook);
  }

  const candidate = normalizeTriviaText(candidateRaw);
  if (!candidate) {
    return false;
  }

  const acceptedAnswers = acceptedAnswersRaw
    .map((value) => normalizeTriviaText(value))
    .filter((value) => value.length > 0);

  for (const accepted of acceptedAnswers) {
    if (matchesAcceptedTextAnswer(candidate, accepted)) {
      return true;
    }
  }

  return false;
}

function parseAcceptedAnswers(value: unknown) {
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

export async function createTriviaPost(input: {
  title: string;
  summary: string | null;
  createdBy: string;
  questions: TriviaQuestionInput[];
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const postRows = await sql<TriviaPostInsertRow[]>`
    insert into trivia_posts (
      title,
      summary,
      created_by,
      published_at
    )
    values (
      ${input.title},
      ${input.summary},
      ${input.createdBy},
      now()
    )
    returning id
  `;

  const postId = toNumber(postRows[0].id);

  for (let index = 0; index < input.questions.length; index += 1) {
    const question = input.questions[index];
    const acceptedAnswers = question.acceptedAnswers
      .map((answer) => answer.trim())
      .filter((answer) => answer.length > 0);

    await sql`
      insert into trivia_post_questions (
        post_id,
        position,
        answer_type,
        prompt,
        accepted_answers
      )
      values (
        ${postId},
        ${index + 1},
        ${question.answerType},
        ${question.prompt},
        ${JSON.stringify(acceptedAnswers)}::jsonb
      )
    `;
  }

  return postId;
}

export async function getLatestPublishedTriviaForMember(memberId: string) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const postRows = await sql<TriviaPostRow[]>`
    select
      id,
      title,
      summary,
      created_at,
      published_at
    from trivia_posts
    where published_at is not null
    order by published_at desc, created_at desc
    limit 1
  `;

  const post = postRows[0];
  if (!post) {
    return {
      post: null,
      questions: [],
      totalParticipants: 0,
      memberSubmission: null,
    } satisfies ActiveTriviaForMember;
  }

  const postId = toNumber(post.id);

  const questionRows = await sql<TriviaQuestionRow[]>`
    select
      id,
      post_id,
      position,
      answer_type,
      prompt,
      accepted_answers
    from trivia_post_questions
    where post_id = ${postId}
    order by position asc, id asc
  `;

  const memberSubmissionRows = await sql<TriviaSubmissionRow[]>`
    select
      id,
      score,
      total_questions,
      created_at
    from trivia_post_submissions
    where post_id = ${postId}
      and member_id = ${memberId}
    limit 1
  `;

  const memberSubmissionRow = memberSubmissionRows[0];
  const memberSubmissionId = memberSubmissionRow ? toNumber(memberSubmissionRow.id) : null;

  const memberAnswerRows =
    memberSubmissionId !== null
      ? await sql<TriviaSubmissionAnswerRow[]>`
          select
            question_id,
            answer_text,
            is_correct
          from trivia_post_submission_answers
          where submission_id = ${memberSubmissionId}
        `
      : [];

  const participantCountRows = await sql<{ count: number }[]>`
    select count(*)::int as count
    from trivia_post_submissions
    where post_id = ${postId}
  `;
  const totalParticipants = Number(participantCountRows[0]?.count ?? 0);

  const questionIds = questionRows.map((row) => toNumber(row.id));
  const statsRows =
    questionIds.length > 0
      ? await sql<TriviaQuestionStatsRow[]>`
          select
            question_id,
            count(*)::int as answered_count,
            sum(case when is_correct then 1 else 0 end)::int as correct_count
          from trivia_post_submission_answers
          where question_id = any(${questionIds})
          group by question_id
        `
      : [];

  const memberAnswerByQuestion = new Map<
    number,
    { answerText: string; isCorrect: boolean }
  >();
  for (const row of memberAnswerRows) {
    memberAnswerByQuestion.set(toNumber(row.question_id), {
      answerText: row.answer_text,
      isCorrect: Boolean(row.is_correct),
    });
  }

  const statsByQuestion = new Map<number, { answeredCount: number; correctCount: number }>();
  for (const row of statsRows) {
    statsByQuestion.set(toNumber(row.question_id), {
      answeredCount: Number(row.answered_count) || 0,
      correctCount: Number(row.correct_count) || 0,
    });
  }

  const questions = questionRows.map((row) => {
    const id = toNumber(row.id);
    const memberAnswer = memberAnswerByQuestion.get(id) ?? null;
    const stats = statsByQuestion.get(id) ?? { answeredCount: 0, correctCount: 0 };
    const denominator = totalParticipants > 0 ? totalParticipants : 1;
    const successRate = clampPercentage((stats.correctCount / denominator) * 100);

    return {
      id,
      position: Number(row.position) || 0,
      answerType: resolveTriviaAnswerType(row.answer_type),
      prompt: row.prompt,
      memberAnswer: memberAnswer ? memberAnswer.answerText : null,
      memberIsCorrect: memberAnswer ? memberAnswer.isCorrect : null,
      answeredCount: stats.answeredCount,
      correctCount: stats.correctCount,
      successRate,
    } satisfies TriviaQuestionForMember;
  });

  return {
    post: {
      id: postId,
      title: post.title,
      summary: post.summary,
      publishedAt: post.published_at,
    },
    questions,
    totalParticipants,
    memberSubmission: memberSubmissionRow
      ? {
          score: Number(memberSubmissionRow.score) || 0,
          totalQuestions: Number(memberSubmissionRow.total_questions) || questions.length,
          createdAt: memberSubmissionRow.created_at,
        }
      : null,
  } satisfies ActiveTriviaForMember;
}

export async function submitTriviaForMember(input: {
  postId: number;
  memberId: string;
  answersByQuestionId: Map<number, string>;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const postRows = await sql<TriviaPostRow[]>`
    select
      id,
      title,
      summary,
      created_at,
      published_at
    from trivia_posts
    where id = ${input.postId}
      and published_at is not null
    limit 1
  `;

  if (postRows.length === 0) {
    return { status: "post_not_found" } satisfies SubmitTriviaResult;
  }

  const questionRows = await sql<TriviaQuestionRow[]>`
    select
      id,
      post_id,
      position,
      answer_type,
      prompt,
      accepted_answers
    from trivia_post_questions
    where post_id = ${input.postId}
    order by position asc, id asc
  `;

  if (questionRows.length === 0) {
    return { status: "post_not_found" } satisfies SubmitTriviaResult;
  }

  const existingRows = await sql<{ id: NumericValue }[]>`
    select id
    from trivia_post_submissions
    where post_id = ${input.postId}
      and member_id = ${input.memberId}
    limit 1
  `;

  if (existingRows.length > 0) {
    return { status: "already_submitted" } satisfies SubmitTriviaResult;
  }

  const scoredAnswers: Array<{
    questionId: number;
    answerText: string;
    isCorrect: boolean;
  }> = [];

  for (const question of questionRows) {
    const questionId = toNumber(question.id);
    const answerText = (input.answersByQuestionId.get(questionId) ?? "").trim();
    if (!answerText) {
      return { status: "missing_answers" } satisfies SubmitTriviaResult;
    }

    const acceptedAnswers = parseAcceptedAnswers(question.accepted_answers);
    const isCorrect = isTriviaAnswerCorrect(
      answerText,
      acceptedAnswers,
      resolveTriviaAnswerType(question.answer_type),
    );
    scoredAnswers.push({
      questionId,
      answerText,
      isCorrect,
    });
  }

  const score = scoredAnswers.filter((answer) => answer.isCorrect).length;
  const totalQuestions = questionRows.length;

  try {
    const submissionRows = await sql<TriviaSubmissionInsertRow[]>`
      insert into trivia_post_submissions (
        post_id,
        member_id,
        score,
        total_questions
      )
      values (
        ${input.postId},
        ${input.memberId},
        ${score},
        ${totalQuestions}
      )
      returning id
    `;

    const submissionId = toNumber(submissionRows[0].id);

    for (const answer of scoredAnswers) {
      await sql`
        insert into trivia_post_submission_answers (
          submission_id,
          question_id,
          answer_text,
          is_correct
        )
        values (
          ${submissionId},
          ${answer.questionId},
          ${answer.answerText},
          ${answer.isCorrect}
        )
      `;
    }
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return { status: "already_submitted" } satisfies SubmitTriviaResult;
    }

    throw error;
  }

  return {
    status: "submitted",
    score,
    totalQuestions,
  } satisfies SubmitTriviaResult;
}

export async function listRecentTriviaPosts(limit = 12) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<TriviaPostRow[]>`
    select
      id,
      title,
      summary,
      created_at,
      published_at
    from trivia_posts
    where published_at is not null
    order by published_at desc, created_at desc
    limit ${normalizeLimit(limit, 100)}
  `;

  return rows.map((row) => ({
    id: toNumber(row.id),
    title: row.title,
    summary: row.summary,
    createdAt: row.created_at,
    publishedAt: row.published_at,
  }));
}
