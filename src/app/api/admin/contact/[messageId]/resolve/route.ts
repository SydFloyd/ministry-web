import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { markContactMessageResolved } from "@/lib/contact-messages";

type RouteContext = {
  params: Promise<{ messageId: string }>;
};

function redirectToAdmin(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/admin", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const { messageId } = await context.params;
  const parsedMessageId = Number.parseInt(messageId, 10);

  if (!Number.isFinite(parsedMessageId) || parsedMessageId <= 0) {
    return redirectToAdmin(request, "error", "contact_invalid_message_id");
  }

  try {
    const didResolve = await markContactMessageResolved({
      messageId: parsedMessageId,
      resolvedByMemberId: session.memberId,
    });

    return redirectToAdmin(
      request,
      "notice",
      didResolve ? "contact_resolved" : "contact_already_resolved_or_missing",
    );
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToAdmin(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToAdmin(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToAdmin(request, "error", "database_unavailable");
    }

    return redirectToAdmin(request, "error", "contact_resolve_failed");
  }
}

