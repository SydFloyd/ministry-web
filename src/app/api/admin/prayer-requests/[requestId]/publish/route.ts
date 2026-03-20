import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { publishPrayerRequestToPrayerPost } from "@/lib/prayer-requests";

type RouteContext = {
  params: Promise<{ requestId: string }>;
};

function redirectToAdmin(request: NextRequest, key: "notice" | "error", code: string) {
  const url = new URL("/admin", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await readSessionFromRequest(request);
  if (!session) {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  if (session.approvalStatus !== "approved") {
    return NextResponse.redirect(new URL("/pending-approval", request.url), {
      status: 303,
    });
  }

  if (session.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url), { status: 303 });
  }

  const { requestId } = await context.params;
  const parsedId = Number.parseInt(requestId, 10);
  if (!Number.isFinite(parsedId) || parsedId <= 0) {
    return redirectToAdmin(request, "error", "prayer_publish_invalid_id");
  }

  try {
    const result = await publishPrayerRequestToPrayerPost({
      prayerRequestId: parsedId,
      publisherMemberId: session.memberId,
    });

    return redirectToAdmin(
      request,
      "notice",
      result === "published"
        ? "prayer_request_published"
        : "prayer_already_reviewed_or_missing",
    );
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToAdmin(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42703") {
      return redirectToAdmin(request, "error", "database_needs_migration");
    }

    if (postgresCode === "42501") {
      return redirectToAdmin(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToAdmin(request, "error", "database_unavailable");
    }

    return redirectToAdmin(request, "error", "prayer_publish_failed");
  }
}
