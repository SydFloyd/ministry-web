import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { submitTriviaForMember } from "@/lib/bible-trivia";

const MAX_MEMBER_ANSWER_LENGTH = 400;

function redirectToTrivia(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/bible-trivia", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

function collectAnswers(formData: FormData) {
  const answersByQuestionId = new Map<number, string>();

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("answer_")) {
      continue;
    }

    const questionId = Number.parseInt(key.slice("answer_".length), 10);
    if (!Number.isFinite(questionId) || questionId <= 0) {
      continue;
    }

    const answerText = String(value ?? "").trim();
    answersByQuestionId.set(questionId, answerText);
  }

  return answersByQuestionId;
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session) {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  if (session.approvalStatus !== "approved") {
    return NextResponse.redirect(new URL("/pending-approval", request.url), {
      status: 303,
    });
  }

  const formData = await request.formData();
  const postId = Number.parseInt(String(formData.get("postId") ?? ""), 10);
  const answersByQuestionId = collectAnswers(formData);

  if (!Number.isFinite(postId) || postId <= 0) {
    return redirectToTrivia(request, "error", "trivia_invalid_post_id");
  }

  for (const [, answer] of answersByQuestionId) {
    if (answer.length > MAX_MEMBER_ANSWER_LENGTH) {
      return redirectToTrivia(request, "error", "trivia_answer_too_long");
    }
  }

  try {
    const result = await submitTriviaForMember({
      postId,
      memberId: session.memberId,
      answersByQuestionId,
    });

    if (result.status === "post_not_found") {
      return redirectToTrivia(request, "error", "trivia_no_active");
    }

    if (result.status === "already_submitted") {
      return redirectToTrivia(request, "notice", "trivia_already_submitted");
    }

    if (result.status === "missing_answers") {
      return redirectToTrivia(request, "error", "trivia_missing_answers");
    }

    return redirectToTrivia(request, "notice", "trivia_submitted");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToTrivia(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToTrivia(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToTrivia(request, "error", "database_unavailable");
    }

    return redirectToTrivia(request, "error", "trivia_submit_failed");
  }
}
