import { NextRequest, NextResponse } from "next/server";
import {
  deleteAdminContentByType,
  isAdminDeletableContentType,
  resolveInternalAppPath,
} from "@/lib/admin-content";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

function redirectToPath(request: NextRequest, destination: string) {
  const url = new URL(destination, request.url);
  return NextResponse.redirect(url, { status: 303 });
}

function redirectToPathWithError(request: NextRequest, destination: string, errorCode: string) {
  const url = new URL(destination, request.url);
  url.searchParams.set("error", errorCode);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const contentTypeInput = String(formData.get("contentType") ?? "").trim();
  const itemId = Number.parseInt(String(formData.get("itemId") ?? ""), 10);
  const returnTo = resolveInternalAppPath(String(formData.get("returnTo") ?? ""), "/admin");
  const confirmTo = resolveInternalAppPath(String(formData.get("confirmTo") ?? ""), "/admin");
  const confirmedIntent = String(formData.get("confirmIntent") ?? "") === "on";

  if (
    !isAdminDeletableContentType(contentTypeInput) ||
    !Number.isFinite(itemId) ||
    itemId <= 0
  ) {
    return redirectToPathWithError(request, confirmTo, "delete_invalid_target");
  }

  if (!confirmedIntent) {
    return redirectToPathWithError(request, confirmTo, "delete_missing_confirmation");
  }

  try {
    const deleted = await deleteAdminContentByType(contentTypeInput, itemId);
    if (!deleted) {
      return redirectToPathWithError(request, confirmTo, "delete_not_found");
    }

    return redirectToPath(request, returnTo);
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToPathWithError(request, confirmTo, "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToPathWithError(request, confirmTo, "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToPathWithError(request, confirmTo, "database_unavailable");
    }

    return redirectToPathWithError(request, confirmTo, "delete_failed");
  }
}
