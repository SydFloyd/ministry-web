import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { submitEncouragementPollVote } from "@/lib/encouragement-wall";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

function redirectToWall(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/encouragement-wall", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session) {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  if (session.approvalStatus !== "approved") {
    return NextResponse.redirect(new URL("/pending-approval", request.url), {
      status: 303,
    });
  }

  const formData = await request.formData();
  const pollId = Number.parseInt(String(formData.get("pollId") ?? ""), 10);
  const optionId = Number.parseInt(String(formData.get("optionId") ?? ""), 10);

  if (!Number.isFinite(pollId) || pollId <= 0 || !Number.isFinite(optionId) || optionId <= 0) {
    return redirectToWall(request, "error", "encouragement_vote_invalid_selection");
  }

  try {
    const saved = await submitEncouragementPollVote({
      pollId,
      optionId,
      memberId: session.memberId,
    });

    if (!saved) {
      return redirectToWall(request, "error", "encouragement_vote_invalid_selection");
    }

    return redirectToWall(request, "notice", "encouragement_vote_saved");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToWall(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToWall(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToWall(request, "error", "database_unavailable");
    }

    return redirectToWall(request, "error", "encouragement_vote_failed");
  }
}
