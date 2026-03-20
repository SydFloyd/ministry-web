import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { markContactMessageResolved } from "@/lib/contact-messages";

type RouteContext = {
  params: Promise<{ messageId: string }>;
};

type ContactResolveResponsePayload = {
  ok: boolean;
  key: "error" | "notice";
  code: string;
};

function resolveInternalPath(rawValue: string | null, fallback: string) {
  if (!rawValue) {
    return fallback;
  }

  const normalized = rawValue.trim();
  if (!normalized.startsWith("/") || normalized.startsWith("//")) {
    return fallback;
  }

  return normalized;
}

function wantsJsonResponse(request: NextRequest) {
  const format = request.nextUrl.searchParams.get("format");
  if (format?.toLowerCase() === "json") {
    return true;
  }

  const accept = request.headers.get("accept") ?? "";
  return accept.toLowerCase().includes("application/json");
}

function respond(
  request: NextRequest,
  key: "error" | "notice",
  code: string,
  redirectToPath: string,
  statusCode = key === "notice" ? 200 : 400,
) {
  if (wantsJsonResponse(request)) {
    return NextResponse.json<ContactResolveResponsePayload>(
      {
        ok: key === "notice",
        key,
        code,
      },
      { status: statusCode },
    );
  }

  const url = new URL(redirectToPath, request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const redirectToPath = resolveInternalPath(
    request.nextUrl.searchParams.get("redirectTo"),
    "/admin",
  );
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    if (wantsJsonResponse(request)) {
      return NextResponse.json<ContactResolveResponsePayload>(
        {
          ok: false,
          key: "error",
          code: "auth_required",
        },
        { status: 401 },
      );
    }

    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const { messageId } = await context.params;
  const parsedMessageId = Number.parseInt(messageId, 10);

  if (!Number.isFinite(parsedMessageId) || parsedMessageId <= 0) {
    return respond(request, "error", "contact_invalid_message_id", redirectToPath);
  }

  try {
    const didResolve = await markContactMessageResolved({
      messageId: parsedMessageId,
      resolvedByMemberId: session.memberId,
    });

    return respond(
      request,
      "notice",
      didResolve ? "contact_resolved" : "contact_already_resolved_or_missing",
      redirectToPath,
    );
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return respond(request, "error", "database_not_initialized", redirectToPath);
    }

    if (postgresCode === "42501") {
      return respond(request, "error", "database_permission_denied", redirectToPath);
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return respond(request, "error", "database_unavailable", redirectToPath);
    }

    return respond(request, "error", "contact_resolve_failed", redirectToPath);
  }
}

