import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { markPraiseReaction } from "@/lib/praise";

function redirectToPraise(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/praise", request.url);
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

  if (!Number.isFinite(postId) || postId <= 0) {
    return redirectToPraise(request, "error", "praise_invalid_post_id");
  }

  try {
    const result = await markPraiseReaction({
      postId,
      memberId: session.memberId,
    });

    if (result === "post_not_found") {
      return redirectToPraise(request, "error", "praise_post_not_found");
    }

    if (result === "already_marked") {
      return redirectToPraise(request, "notice", "praise_already_marked");
    }

    return redirectToPraise(request, "notice", "praise_marked");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToPraise(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToPraise(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToPraise(request, "error", "database_unavailable");
    }

    return redirectToPraise(request, "error", "praise_reaction_failed");
  }
}
