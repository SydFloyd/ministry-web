import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { setMemberApprovalStatus } from "@/lib/auth/member-auth";

type RouteContext = {
  params: Promise<{ memberId: string }>;
};

function redirectWithError(request: NextRequest, code: string) {
  const url = new URL("/admin", request.url);
  url.searchParams.set("error", code);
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

  if (requestedStatus !== "approved" && requestedStatus !== "rejected") {
    return redirectWithError(request, "invalid_approval_status");
  }

  try {
    const didUpdate = await setMemberApprovalStatus({
      memberId,
      approvalStatus: requestedStatus,
      approvedBy: session.memberId,
    });

    const url = new URL("/admin", request.url);
    url.searchParams.set("notice", didUpdate ? "approval_updated" : "member_not_found");
    return NextResponse.redirect(url, { status: 303 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectWithError(request, "database_unavailable");
    }

    return redirectWithError(request, "approval_update_failed");
  }
}
