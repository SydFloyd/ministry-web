import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { createMinistryEvent, isMinistryEventCategory } from "@/lib/ministry-events";

const MAX_TITLE_LENGTH = 180;
const MAX_DESCRIPTION_LENGTH = 5000;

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

function parseDateTime(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const categoryInput = String(formData.get("category") ?? "").trim().toLowerCase();
  const startsAtInput = String(formData.get("startsAt") ?? "");
  const endsAtInput = String(formData.get("endsAt") ?? "");
  const isPublic = String(formData.get("isPublic") ?? "") === "on";
  const redirectTo = resolveAdminPath(String(formData.get("redirectTo") ?? "/admin/create/events"));

  if (!title || !startsAtInput) {
    return redirectToAdmin(request, "error", "event_missing_fields", redirectTo);
  }

  if (!isMinistryEventCategory(categoryInput)) {
    return redirectToAdmin(request, "error", "event_invalid_category", redirectTo);
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return redirectToAdmin(request, "error", "event_title_too_long", redirectTo);
  }

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return redirectToAdmin(request, "error", "event_description_too_long", redirectTo);
  }

  const startsAt = parseDateTime(startsAtInput);
  if (!startsAt) {
    return redirectToAdmin(request, "error", "event_invalid_start", redirectTo);
  }

  const endsAt = endsAtInput ? parseDateTime(endsAtInput) : null;
  if (endsAtInput && !endsAt) {
    return redirectToAdmin(request, "error", "event_invalid_end", redirectTo);
  }

  if (endsAt && endsAt.getTime() < startsAt.getTime()) {
    return redirectToAdmin(request, "error", "event_end_before_start", redirectTo);
  }

  try {
    await createMinistryEvent({
      title,
      description: description || null,
      category: categoryInput,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt ? endsAt.toISOString() : null,
      isPublic,
    });

    return redirectToAdmin(request, "notice", "event_created", redirectTo);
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

    return redirectToAdmin(request, "error", "event_create_failed", redirectTo);
  }
}

