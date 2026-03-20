import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import {
  createTriviaPost,
  isTriviaAnswerType,
  normalizeBibleBookAnswer,
  normalizeTriviaNumberAnswer,
  normalizeTriviaText,
  type TriviaAnswerType,
  type TriviaQuestionInput,
} from "@/lib/bible-trivia";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MAX_TITLE_LENGTH = 180;
const MAX_SUMMARY_LENGTH = 320;
const MAX_QUESTIONS = 10;
const MIN_QUESTIONS = 1;
const MAX_PROMPT_LENGTH = 600;
const MAX_ANSWER_LENGTH = 180;
const MAX_ANSWERS_PER_QUESTION = 20;

function resolveAdminPath(candidate: string) {
  if (candidate.startsWith("/admin") && !candidate.startsWith("//")) {
    return candidate;
  }

  return "/admin";
}

function redirectToAdmin(
  request: NextRequest,
  key: "error" | "notice",
  code: string,
  destination = "/admin",
) {
  const url = new URL(destination, request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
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
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const redirectTo = resolveAdminPath(
    String(formData.get("redirectTo") ?? "/admin/create/bible-trivia"),
  );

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

  try {
    await createTriviaPost({
      title,
      summary: summary || null,
      createdBy: session.memberId,
      questions,
    });

    return redirectToAdmin(request, "notice", "trivia_created", redirectTo);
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

    return redirectToAdmin(request, "error", "trivia_create_failed", redirectTo);
  }
}
