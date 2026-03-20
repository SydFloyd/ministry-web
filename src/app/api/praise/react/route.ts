import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { togglePraiseReaction } from "@/lib/praise";

function redirectToPraise(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/praise", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

function isJsonRequest(request: NextRequest) {
  const accept = request.headers.get("accept") ?? "";
  const requestedWith = request.headers.get("x-requested-with") ?? "";
  return (
    accept.toLowerCase().includes("application/json") ||
    requestedWith.toLowerCase() === "xmlhttprequest"
  );
}

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  const shouldReturnJson = isJsonRequest(request);
  const session = await readSessionFromRequest(request);
  if (!session) {
    if (shouldReturnJson) {
      return jsonError("sign_in_required", 401);
    }
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  if (session.approvalStatus !== "approved") {
    if (shouldReturnJson) {
      return jsonError("approval_required", 403);
    }
    return NextResponse.redirect(new URL("/pending-approval", request.url), {
      status: 303,
    });
  }

  const formData = await request.formData();
  const postId = Number.parseInt(String(formData.get("postId") ?? ""), 10);

  if (!Number.isFinite(postId) || postId <= 0) {
    if (shouldReturnJson) {
      return jsonError("praise_invalid_post_id", 400);
    }
    return redirectToPraise(request, "error", "praise_invalid_post_id");
  }

  try {
    const result = await togglePraiseReaction({
      postId,
      memberId: session.memberId,
    });

    if (result === "post_not_found") {
      if (shouldReturnJson) {
        return jsonError("praise_post_not_found", 404);
      }
      return redirectToPraise(request, "error", "praise_post_not_found");
    }

    if (result === "removed") {
      if (shouldReturnJson) {
        return NextResponse.json({ result: "removed" });
      }
      return redirectToPraise(request, "notice", "praise_unmarked");
    }

    if (shouldReturnJson) {
      return NextResponse.json({ result: "added" });
    }
    return redirectToPraise(request, "notice", "praise_marked");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      if (shouldReturnJson) {
        return jsonError("database_not_initialized", 500);
      }
      return redirectToPraise(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      if (shouldReturnJson) {
        return jsonError("database_permission_denied", 403);
      }
      return redirectToPraise(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      if (shouldReturnJson) {
        return jsonError("database_unavailable", 503);
      }
      return redirectToPraise(request, "error", "database_unavailable");
    }

    if (shouldReturnJson) {
      return jsonError("praise_reaction_failed", 500);
    }
    return redirectToPraise(request, "error", "praise_reaction_failed");
  }
}
