import { NextRequest, NextResponse } from "next/server";
import { resolveInternalAppPath } from "@/lib/admin-content";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { setMemberApprovalStatus } from "@/lib/auth/member-auth";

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
  const requestedStatus = String(formData.get("status") ?? "");
  const destinationPath = resolveInternalAppPath(String(formData.get("returnTo") ?? ""), "/admin");

  if (requestedStatus !== "approved" && requestedStatus !== "rejected") {
    return redirectWithError(request, "invalid_approval_status", destinationPath);
  }

  try {
    const result = await setMemberApprovalStatus({
      memberId,
      approvalStatus: requestedStatus,
      approvedBy: session.memberId,
    });

    if (result === "member_not_found") {
      return redirectWithNotice(request, "member_not_found", destinationPath);
    }

    if (result === "no_change") {
      return redirectWithNotice(request, "approval_no_change", destinationPath);
    }

    return redirectWithNotice(request, "approval_updated", destinationPath);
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

    return redirectWithError(request, "approval_update_failed", destinationPath);
  }
}
