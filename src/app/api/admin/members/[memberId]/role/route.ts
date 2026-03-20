import { NextRequest, NextResponse } from "next/server";
import { resolveInternalAppPath } from "@/lib/admin-content";
import { isMemberRole } from "@/lib/auth/constants";
import { getMemberProfileById, setMemberRole } from "@/lib/auth/member-auth";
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

function normalizeEmail(emailInput: string) {
  return emailInput.trim().toLowerCase();
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const { memberId } = await context.params;
  const formData = await request.formData();
  const roleInput = String(formData.get("role") ?? "").trim().toLowerCase();
  const destinationPath = resolveInternalAppPath(String(formData.get("returnTo") ?? ""), "/admin");
  if (!isMemberRole(roleInput)) {
    return redirectWithError(request, "member_role_invalid_role", destinationPath);
  }

  if (memberId === session.memberId && roleInput !== "admin") {
    return redirectWithError(request, "member_role_self_demote_disallowed", destinationPath);
  }

  try {
    const protectedAdminEmail = normalizeEmail(process.env.PROTECTED_ADMIN_EMAIL ?? "");
    if (roleInput !== "admin" && protectedAdminEmail.length > 0) {
      const targetMember = await getMemberProfileById(memberId);
      if (!targetMember) {
        return redirectWithNotice(request, "member_not_found", destinationPath);
      }

      if (normalizeEmail(targetMember.email) === protectedAdminEmail) {
        return redirectWithError(request, "protected_admin_demotion_disallowed", destinationPath);
      }
    }

    const result = await setMemberRole({
      memberId,
      role: roleInput,
      changedBy: session.memberId,
    });

    if (result === "member_not_found") {
      return redirectWithNotice(request, "member_not_found", destinationPath);
    }

    if (result === "no_change") {
      return redirectWithNotice(request, "member_role_no_change", destinationPath);
    }

    return redirectWithNotice(
      request,
      roleInput === "admin" ? "member_promoted" : "member_demoted",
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

    return redirectWithError(request, "member_role_update_failed", destinationPath);
  }
}
