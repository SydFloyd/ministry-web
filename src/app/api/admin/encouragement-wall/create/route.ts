import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { createEncouragementPost } from "@/lib/encouragement-wall";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MAX_TITLE_LENGTH = 180;
const MAX_BODY_LENGTH = 5000;
const MAX_POLL_QUESTION_LENGTH = 280;
const MAX_POLL_OPTION_LENGTH = 120;
const MAX_POLL_OPTIONS = 6;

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

function parsePollOptions(rawOptions: string) {
  return rawOptions
    .split(/\r?\n/g)
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const pollQuestion = String(formData.get("pollQuestion") ?? "").trim();
  const pollOptionsRaw = String(formData.get("pollOptions") ?? "");
  const pollOptions = parsePollOptions(pollOptionsRaw);
  const redirectTo = resolveAdminPath(
    String(formData.get("redirectTo") ?? "/admin/create/encouragement-wall"),
  );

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

  try {
    await createEncouragementPost({
      title,
      body,
      createdBy: session.memberId,
      pollQuestion: pollQuestion || null,
      pollOptions,
    });

    return redirectToAdmin(request, "notice", "encouragement_created", redirectTo);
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

    return redirectToAdmin(request, "error", "encouragement_create_failed", redirectTo);
  }
}
