import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { markPrayerCircleReaction } from "@/lib/prayer-circle";

function redirectToPrayerCircle(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/prayer-circle", request.url);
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
    return redirectToPrayerCircle(request, "error", "prayer_circle_invalid_post_id");
  }

  try {
    const result = await markPrayerCircleReaction({
      postId,
      memberId: session.memberId,
    });

    if (result === "post_not_found") {
      return redirectToPrayerCircle(request, "error", "prayer_circle_post_not_found");
    }

    if (result === "already_marked") {
      return redirectToPrayerCircle(request, "notice", "prayer_circle_already_marked");
    }

    return redirectToPrayerCircle(request, "notice", "prayer_circle_marked");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToPrayerCircle(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToPrayerCircle(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToPrayerCircle(request, "error", "database_unavailable");
    }

    return redirectToPrayerCircle(request, "error", "prayer_circle_reaction_failed");
  }
}
