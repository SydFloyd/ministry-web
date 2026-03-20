import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { createEncouragementComment } from "@/lib/encouragement-wall";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MAX_COMMENT_LENGTH = 1200;

function redirectToWall(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/encouragement-wall", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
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
  const commentText = String(formData.get("commentText") ?? "").trim();

  if (!Number.isFinite(postId) || postId <= 0) {
    return redirectToWall(request, "error", "encouragement_invalid_post_id");
  }

  if (!commentText) {
    return redirectToWall(request, "error", "encouragement_comment_missing_text");
  }

  if (commentText.length > MAX_COMMENT_LENGTH) {
    return redirectToWall(request, "error", "encouragement_comment_too_long");
  }

  try {
    const created = await createEncouragementComment({
      postId,
      memberId: session.memberId,
      commentText,
    });

    if (!created) {
      return redirectToWall(request, "error", "encouragement_post_not_found");
    }

    return redirectToWall(request, "notice", "encouragement_comment_added");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToWall(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToWall(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToWall(request, "error", "database_unavailable");
    }

    return redirectToWall(request, "error", "encouragement_comment_failed");
  }
}
