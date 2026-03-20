import { NextRequest, NextResponse } from "next/server";
import {
  isAdminDeletableContentType,
  resolveInternalAppPath,
  updateAdminContentByType,
} from "@/lib/admin-content";
import { readSessionFromRequest } from "@/lib/auth/session";
import {
  isTriviaAnswerType,
  normalizeBibleBookAnswer,
  normalizeTriviaNumberAnswer,
  normalizeTriviaText,
  type TriviaAnswerType,
  type TriviaQuestionInput,
} from "@/lib/bible-trivia";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { isMinistryEventCategory } from "@/lib/ministry-events";

const MAX_TITLE_LENGTH = 180;
const MAX_SUMMARY_LENGTH = 320;
const MAX_BODY_LENGTH = 5000;
const MAX_PRAYER_REQUEST_LENGTH = 4000;
const MAX_POLL_QUESTION_LENGTH = 280;
const MAX_POLL_OPTION_LENGTH = 120;
const MAX_POLL_OPTIONS = 6;
const MAX_DISPLAY_NAME_LENGTH = 160;
const MAX_QUESTIONS = 10;
const MIN_QUESTIONS = 1;
const MAX_PROMPT_LENGTH = 600;
const MAX_ANSWER_LENGTH = 180;
const MAX_ANSWERS_PER_QUESTION = 20;
const prayerRequestStatuses = ["open", "answered", "archived"] as const;

type PrayerRequestStatus = (typeof prayerRequestStatuses)[number];

function isPrayerRequestStatus(value: string): value is PrayerRequestStatus {
  return (prayerRequestStatuses as readonly string[]).includes(value);
}

function isCelebrationType(value: string): value is "birthday" | "anniversary" {
  return value === "birthday" || value === "anniversary";
}

function redirectToAdmin(
  request: NextRequest,
  key: "error" | "notice",
  code: string,
  destination: string,
) {
  const url = new URL(destination, request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

function parseDateTime(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function parseOptionalYear(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return parsed;
}

function parsePollOptions(rawOptions: string) {
  const unique = new Map<string, string>();

  for (const option of rawOptions.split(/\r?\n/g).map((value) => value.trim())) {
    if (!option) {
      continue;
    }

    const key = option.toLowerCase();
    if (!unique.has(key)) {
      unique.set(key, option);
    }
  }

  return Array.from(unique.values());
}

function parseAcceptedAnswers(rawValue: string) {
  return rawValue
    .split(/[\r\n,;]+/g)
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

function sanitizeAcceptedAnswers(values: string[], answerType: TriviaAnswerType) {
  const unique = new Map<string, string>();
  let hadInvalidAnswer = false;

  for (const value of values) {
    if (answerType === "number") {
      const normalizedNumber = normalizeTriviaNumberAnswer(value);
      if (!normalizedNumber) {
        hadInvalidAnswer = true;
        continue;
      }

      if (!unique.has(normalizedNumber)) {
        unique.set(normalizedNumber, normalizedNumber);
      }
      continue;
    }

    if (answerType === "book") {
      const canonicalBook = normalizeBibleBookAnswer(value);
      if (!canonicalBook) {
        hadInvalidAnswer = true;
        continue;
      }

      const key = normalizeTriviaText(canonicalBook);
      if (!unique.has(key)) {
        unique.set(key, canonicalBook);
      }
      continue;
    }

    const key = normalizeTriviaText(value);
    if (!key) {
      hadInvalidAnswer = true;
      continue;
    }

    if (!unique.has(key)) {
      unique.set(key, value);
    }
  }

  return {
    acceptedAnswers: Array.from(unique.values()),
    hadInvalidAnswer,
  };
}

function getInvalidAnswerErrorCode(answerType: TriviaAnswerType) {
  if (answerType === "number") {
    return "trivia_number_answer_invalid";
  }

  if (answerType === "book") {
    return "trivia_book_answer_invalid";
  }

  return "trivia_question_missing_answers";
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const contentTypeInput = String(formData.get("contentType") ?? "").trim();
  const itemId = Number.parseInt(String(formData.get("itemId") ?? ""), 10);
  const fallbackEditPath =
    isAdminDeletableContentType(contentTypeInput) && Number.isFinite(itemId) && itemId > 0
      ? `/admin/edit/${contentTypeInput}/${itemId}`
      : "/admin";
  const redirectTo = resolveInternalAppPath(
    String(formData.get("redirectTo") ?? ""),
    fallbackEditPath,
  );

  if (
    !isAdminDeletableContentType(contentTypeInput) ||
    !Number.isFinite(itemId) ||
    itemId <= 0
  ) {
    return redirectToAdmin(request, "error", "edit_invalid_target", "/admin");
  }

  try {
    if (contentTypeInput === "news") {
      const title = String(formData.get("title") ?? "").trim();
      const summary = String(formData.get("summary") ?? "").trim();
      const body = String(formData.get("body") ?? "").trim();
      const publishNow = String(formData.get("publishNow") ?? "") === "on";

      if (!title || !body) {
        return redirectToAdmin(request, "error", "news_missing_fields", redirectTo);
      }

      if (title.length > MAX_TITLE_LENGTH) {
        return redirectToAdmin(request, "error", "news_title_too_long", redirectTo);
      }

      if (summary.length > MAX_SUMMARY_LENGTH) {
        return redirectToAdmin(request, "error", "news_summary_too_long", redirectTo);
      }

      const updated = await updateAdminContentByType({
        contentType: "news",
        itemId,
        title,
        summary: summary || null,
        body,
        isPublished: publishNow,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "news_updated", redirectTo);
    }

    if (contentTypeInput === "prayer-requests") {
      const displayNameInput = String(formData.get("displayName") ?? "").trim();
      const isAnonymous = String(formData.get("isAnonymous") ?? "") === "on";
      const requestText = String(formData.get("requestText") ?? "").trim();
      const status = String(formData.get("status") ?? "")
        .trim()
        .toLowerCase();

      if (!requestText) {
        return redirectToAdmin(request, "error", "prayer_missing_text", redirectTo);
      }

      if (requestText.length > MAX_PRAYER_REQUEST_LENGTH) {
        return redirectToAdmin(request, "error", "prayer_too_long", redirectTo);
      }

      if (!isPrayerRequestStatus(status)) {
        return redirectToAdmin(request, "error", "prayer_invalid_status", redirectTo);
      }

      const displayName = isAnonymous ? null : displayNameInput || null;

      const updated = await updateAdminContentByType({
        contentType: "prayer-requests",
        itemId,
        displayName,
        isAnonymous,
        requestText,
        status,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "prayer_request_updated", redirectTo);
    }

    if (contentTypeInput === "prayer-circle") {
      const title = String(formData.get("title") ?? "").trim();
      const body = String(formData.get("body") ?? "").trim();

      if (!title || !body) {
        return redirectToAdmin(request, "error", "prayer_circle_missing_fields", redirectTo);
      }

      if (title.length > MAX_TITLE_LENGTH) {
        return redirectToAdmin(request, "error", "prayer_circle_title_too_long", redirectTo);
      }

      if (body.length > MAX_BODY_LENGTH) {
        return redirectToAdmin(request, "error", "prayer_circle_body_too_long", redirectTo);
      }

      const updated = await updateAdminContentByType({
        contentType: "prayer-circle",
        itemId,
        title,
        body,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "prayer_circle_updated", redirectTo);
    }

    if (contentTypeInput === "praise") {
      const title = String(formData.get("title") ?? "").trim();
      const body = String(formData.get("body") ?? "").trim();

      if (!title || !body) {
        return redirectToAdmin(request, "error", "praise_missing_fields", redirectTo);
      }

      if (title.length > MAX_TITLE_LENGTH) {
        return redirectToAdmin(request, "error", "praise_title_too_long", redirectTo);
      }

      if (body.length > MAX_BODY_LENGTH) {
        return redirectToAdmin(request, "error", "praise_body_too_long", redirectTo);
      }

      const updated = await updateAdminContentByType({
        contentType: "praise",
        itemId,
        title,
        body,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "praise_updated", redirectTo);
    }

    if (contentTypeInput === "encouragement-wall") {
      const title = String(formData.get("title") ?? "").trim();
      const body = String(formData.get("body") ?? "").trim();
      const pollQuestion = String(formData.get("pollQuestion") ?? "").trim();
      const pollOptionsRaw = String(formData.get("pollOptions") ?? "");
      const pollOptions = parsePollOptions(pollOptionsRaw);

      if (!title || !body) {
        return redirectToAdmin(request, "error", "encouragement_missing_fields", redirectTo);
      }

      if (title.length > MAX_TITLE_LENGTH) {
        return redirectToAdmin(request, "error", "encouragement_title_too_long", redirectTo);
      }

      if (body.length > MAX_BODY_LENGTH) {
        return redirectToAdmin(request, "error", "encouragement_body_too_long", redirectTo);
      }

      if (pollQuestion.length > MAX_POLL_QUESTION_LENGTH) {
        return redirectToAdmin(request, "error", "encouragement_poll_question_too_long", redirectTo);
      }

      if (pollOptions.some((option) => option.length > MAX_POLL_OPTION_LENGTH)) {
        return redirectToAdmin(request, "error", "encouragement_poll_option_too_long", redirectTo);
      }

      if (pollOptions.length > MAX_POLL_OPTIONS) {
        return redirectToAdmin(request, "error", "encouragement_poll_too_many_options", redirectTo);
      }

      if (pollQuestion.length > 0 && pollOptions.length < 2) {
        return redirectToAdmin(request, "error", "encouragement_poll_needs_options", redirectTo);
      }

      if (pollQuestion.length === 0 && pollOptions.length > 0) {
        return redirectToAdmin(
          request,
          "error",
          "encouragement_poll_missing_question",
          redirectTo,
        );
      }

      const updated = await updateAdminContentByType({
        contentType: "encouragement-wall",
        itemId,
        title,
        body,
        pollQuestion: pollQuestion || null,
        pollOptions,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "encouragement_updated", redirectTo);
    }

    if (contentTypeInput === "events") {
      const title = String(formData.get("title") ?? "").trim();
      const description = String(formData.get("description") ?? "").trim();
      const categoryInput = String(formData.get("category") ?? "").trim().toLowerCase();
      const startsAtInput = String(formData.get("startsAt") ?? "");
      const endsAtInput = String(formData.get("endsAt") ?? "");
      const isPublic = String(formData.get("isPublic") ?? "") === "on";

      if (!title || !startsAtInput) {
        return redirectToAdmin(request, "error", "event_missing_fields", redirectTo);
      }

      if (!isMinistryEventCategory(categoryInput)) {
        return redirectToAdmin(request, "error", "event_invalid_category", redirectTo);
      }

      if (title.length > MAX_TITLE_LENGTH) {
        return redirectToAdmin(request, "error", "event_title_too_long", redirectTo);
      }

      if (description.length > MAX_BODY_LENGTH) {
        return redirectToAdmin(request, "error", "event_description_too_long", redirectTo);
      }

      const startsAt = parseDateTime(startsAtInput);
      if (!startsAt) {
        return redirectToAdmin(request, "error", "event_invalid_start", redirectTo);
      }

      const endsAt = endsAtInput ? parseDateTime(endsAtInput) : null;
      if (endsAtInput && !endsAt) {
        return redirectToAdmin(request, "error", "event_invalid_end", redirectTo);
      }

      if (endsAt && endsAt.getTime() < startsAt.getTime()) {
        return redirectToAdmin(request, "error", "event_end_before_start", redirectTo);
      }

      const updated = await updateAdminContentByType({
        contentType: "events",
        itemId,
        title,
        description: description || null,
        category: categoryInput,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt ? endsAt.toISOString() : null,
        isPublic,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "event_updated", redirectTo);
    }

    if (contentTypeInput === "birthdays-anniversaries") {
      const displayName = String(formData.get("displayName") ?? "").trim();
      const celebrationType = String(formData.get("celebrationType") ?? "")
        .trim()
        .toLowerCase();
      const month = Number.parseInt(String(formData.get("month") ?? ""), 10);
      const day = Number.parseInt(String(formData.get("day") ?? ""), 10);
      const year = parseOptionalYear(String(formData.get("year") ?? ""));
      const isPublic = String(formData.get("isPublic") ?? "") === "on";

      if (!displayName || !Number.isFinite(month) || !Number.isFinite(day)) {
        return redirectToAdmin(request, "error", "celebration_missing_fields", redirectTo);
      }

      if (!isCelebrationType(celebrationType)) {
        return redirectToAdmin(request, "error", "celebration_invalid_type", redirectTo);
      }

      if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
        return redirectToAdmin(request, "error", "celebration_name_too_long", redirectTo);
      }

      if (month < 1 || month > 12) {
        return redirectToAdmin(request, "error", "celebration_invalid_month", redirectTo);
      }

      if (day < 1 || day > 31) {
        return redirectToAdmin(request, "error", "celebration_invalid_day", redirectTo);
      }

      if (year !== null && (year < 1900 || year > 2200)) {
        return redirectToAdmin(request, "error", "celebration_invalid_year", redirectTo);
      }

      const updated = await updateAdminContentByType({
        contentType: "birthdays-anniversaries",
        itemId,
        displayName,
        celebrationType,
        month,
        day,
        year,
        isPublic,
      });

      if (!updated) {
        return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
      }

      return redirectToAdmin(request, "notice", "celebration_updated", redirectTo);
    }

    const title = String(formData.get("title") ?? "").trim();
    const summary = String(formData.get("summary") ?? "").trim();

    if (!title) {
      return redirectToAdmin(request, "error", "trivia_missing_title", redirectTo);
    }

    if (title.length > MAX_TITLE_LENGTH) {
      return redirectToAdmin(request, "error", "trivia_title_too_long", redirectTo);
    }

    if (summary.length > MAX_SUMMARY_LENGTH) {
      return redirectToAdmin(request, "error", "trivia_summary_too_long", redirectTo);
    }

    const questions: TriviaQuestionInput[] = [];

    for (let i = 1; i <= MAX_QUESTIONS; i += 1) {
      const prompt = String(formData.get(`questionPrompt_${i}`) ?? "").trim();
      const answerTypeInput = String(formData.get(`questionType_${i}`) ?? "text")
        .trim()
        .toLowerCase();
      const answersRaw = String(formData.get(`questionAnswers_${i}`) ?? "");
      const parsedAnswers = parseAcceptedAnswers(answersRaw);

      if (!prompt && parsedAnswers.length === 0) {
        continue;
      }

      if (!isTriviaAnswerType(answerTypeInput)) {
        return redirectToAdmin(request, "error", "trivia_invalid_answer_type", redirectTo);
      }

      if (!prompt) {
        return redirectToAdmin(request, "error", "trivia_question_missing_prompt", redirectTo);
      }

      if (prompt.length > MAX_PROMPT_LENGTH) {
        return redirectToAdmin(request, "error", "trivia_question_prompt_too_long", redirectTo);
      }

      if (parsedAnswers.length === 0) {
        return redirectToAdmin(request, "error", "trivia_question_missing_answers", redirectTo);
      }

      if (parsedAnswers.length > MAX_ANSWERS_PER_QUESTION) {
        return redirectToAdmin(request, "error", "trivia_too_many_answers", redirectTo);
      }

      if (parsedAnswers.some((answer) => answer.length > MAX_ANSWER_LENGTH)) {
        return redirectToAdmin(request, "error", "trivia_answer_too_long", redirectTo);
      }

      const { acceptedAnswers, hadInvalidAnswer } = sanitizeAcceptedAnswers(
        parsedAnswers,
        answerTypeInput,
      );

      if (hadInvalidAnswer) {
        return redirectToAdmin(
          request,
          "error",
          getInvalidAnswerErrorCode(answerTypeInput),
          redirectTo,
        );
      }

      if (acceptedAnswers.length === 0) {
        return redirectToAdmin(request, "error", "trivia_question_missing_answers", redirectTo);
      }

      questions.push({
        prompt,
        answerType: answerTypeInput,
        acceptedAnswers,
      });
    }

    if (questions.length < MIN_QUESTIONS) {
      return redirectToAdmin(request, "error", "trivia_questions_required", redirectTo);
    }

    if (questions.length > MAX_QUESTIONS) {
      return redirectToAdmin(request, "error", "trivia_too_many_questions", redirectTo);
    }

    const updated = await updateAdminContentByType({
      contentType: "bible-trivia",
      itemId,
      title,
      summary: summary || null,
      questions,
    });

    if (!updated) {
      return redirectToAdmin(request, "error", "edit_item_not_found", redirectTo);
    }

    return redirectToAdmin(request, "notice", "trivia_updated", redirectTo);
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToAdmin(request, "error", "database_not_initialized", redirectTo);
    }

    if (postgresCode === "42501") {
      return redirectToAdmin(request, "error", "database_permission_denied", redirectTo);
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToAdmin(request, "error", "database_unavailable", redirectTo);
    }

    return redirectToAdmin(request, "error", "edit_update_failed", redirectTo);
  }
}
