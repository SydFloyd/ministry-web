import { NextRequest, NextResponse } from "next/server";
import { resolveInternalAppPath } from "@/lib/admin-content";
import { setMemberApprovalStatus } from "@/lib/auth/member-auth";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

type RouteContext = {
  params: Promise<{ memberId: string }>;
};

function redirectWithError(request: NextRequest, code: string, destinationPath = "/admin") {
  const url = new URL(destinationPath, request.url);
  url.searchParams.set("error", code);
  return NextResponse.redirect(url, { status: 303 });
}

function redirectWithNotice(request: NextRequest, code: string, destinationPath = "/admin") {
  const url = new URL(destinationPath, request.url);
  url.searchParams.set("notice", code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const { memberId } = await context.params;
  const formData = await request.formData();
  const action = String(formData.get("action") ?? "").trim().toLowerCase();
  const destinationPath = resolveInternalAppPath(String(formData.get("returnTo") ?? ""), "/admin");

  if (action !== "suspend" && action !== "reactivate") {
    return redirectWithError(request, "member_access_invalid_action", destinationPath);
  }

  if (memberId === session.memberId && action === "suspend") {
    return redirectWithError(request, "member_access_self_suspend_disallowed", destinationPath);
  }

  const targetStatus = action === "reactivate" ? "approved" : "rejected";

  try {
    const result = await setMemberApprovalStatus({
      memberId,
      approvalStatus: targetStatus,
      approvedBy: session.memberId,
    });

    if (result === "member_not_found") {
      return redirectWithNotice(request, "member_not_found", destinationPath);
    }

    if (result === "no_change") {
      return redirectWithNotice(
        request,
        action === "reactivate" ? "member_already_reactivated" : "member_already_suspended",
        destinationPath,
      );
    }

    return redirectWithNotice(
      request,
      action === "reactivate" ? "member_reactivated" : "member_suspended",
      destinationPath,
    );
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);
    if (postgresCode === "42P01") {
      return redirectWithError(request, "database_not_initialized", destinationPath);
    }

    if (postgresCode === "42501") {
      return redirectWithError(request, "database_permission_denied", destinationPath);
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectWithError(request, "database_unavailable", destinationPath);
    }

    return redirectWithError(request, "member_access_update_failed", destinationPath);
  }
}
