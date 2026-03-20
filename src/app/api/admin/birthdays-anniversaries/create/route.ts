import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { createCelebration, celebrationTypes, type CelebrationType } from "@/lib/celebrations";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MAX_DISPLAY_NAME_LENGTH = 160;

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

function isCelebrationType(value: string): value is CelebrationType {
  return (celebrationTypes as readonly string[]).includes(value);
}

function parseOptionalYear(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed)) {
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
  const displayName = String(formData.get("displayName") ?? "").trim();
  const celebrationTypeInput = String(formData.get("celebrationType") ?? "").trim().toLowerCase();
  const month = Number.parseInt(String(formData.get("month") ?? ""), 10);
  const day = Number.parseInt(String(formData.get("day") ?? ""), 10);
  const year = parseOptionalYear(String(formData.get("year") ?? ""));
  const isPublic = String(formData.get("isPublic") ?? "") === "on";
  const redirectTo = resolveAdminPath(
    String(formData.get("redirectTo") ?? "/admin/create/birthdays-anniversaries"),
  );

  if (!displayName || !Number.isFinite(month) || !Number.isFinite(day)) {
    return redirectToAdmin(request, "error", "celebration_missing_fields", redirectTo);
  }

  if (!isCelebrationType(celebrationTypeInput)) {
    return redirectToAdmin(request, "error", "celebration_invalid_type", redirectTo);
  }

  if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    return redirectToAdmin(request, "error", "celebration_name_too_long", redirectTo);
  }

  if (month < 1 || month > 12) {
    return redirectToAdmin(request, "error", "celebration_invalid_month", redirectTo);
  }

  if (day < 1 || day > 31) {
    return redirectToAdmin(request, "error", "celebration_invalid_day", redirectTo);
  }

  if (year !== null && (year < 1900 || year > 2200)) {
    return redirectToAdmin(request, "error", "celebration_invalid_year", redirectTo);
  }

  try {
    await createCelebration({
      displayName,
      celebrationType: celebrationTypeInput,
      month,
      day,
      year,
      isPublic,
    });

    return redirectToAdmin(request, "notice", "celebration_created", redirectTo);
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

    return redirectToAdmin(request, "error", "celebration_create_failed", redirectTo);
  }
}

