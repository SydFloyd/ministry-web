import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { createPrayerCirclePost } from "@/lib/prayer-circle";

const MAX_TITLE_LENGTH = 180;
const MAX_BODY_LENGTH = 5000;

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

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const redirectTo = resolveAdminPath(
    String(formData.get("redirectTo") ?? "/admin/create/prayer-circle"),
  );

  if (!title || !body) {
    return redirectToAdmin(request, "error", "prayer_circle_missing_fields", redirectTo);
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return redirectToAdmin(request, "error", "prayer_circle_title_too_long", redirectTo);
  }

  if (body.length > MAX_BODY_LENGTH) {
    return redirectToAdmin(request, "error", "prayer_circle_body_too_long", redirectTo);
  }

  try {
    await createPrayerCirclePost({
      title,
      body,
      createdBy: session.memberId,
    });

    return redirectToAdmin(request, "notice", "prayer_circle_created", redirectTo);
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

    return redirectToAdmin(request, "error", "prayer_circle_create_failed", redirectTo);
  }
}
