import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { createPrayerRequest } from "@/lib/prayer-requests";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MAX_PRAYER_REQUEST_LENGTH = 4000;

function redirectToPrayerRequests(request: NextRequest, key: "notice" | "error", code: string) {
  const url = new URL("/prayer-requests", request.url);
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
  const requestText = String(formData.get("requestText") ?? "").trim();
  const isAnonymous = String(formData.get("isAnonymous") ?? "") === "on";

  if (!requestText) {
    return redirectToPrayerRequests(request, "error", "prayer_missing_text");
  }

  if (requestText.length > MAX_PRAYER_REQUEST_LENGTH) {
    return redirectToPrayerRequests(request, "error", "prayer_too_long");
  }

  const displayName = isAnonymous ? null : session.fullName ?? session.email;

  try {
    await createPrayerRequest({
      memberId: session.memberId,
      displayName,
      isAnonymous,
      requestText,
    });

    return redirectToPrayerRequests(request, "notice", "prayer_submitted");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToPrayerRequests(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42703") {
      return redirectToPrayerRequests(request, "error", "database_needs_migration");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToPrayerRequests(request, "error", "database_unavailable");
    }

    return redirectToPrayerRequests(request, "error", "prayer_submit_failed");
  }
}
