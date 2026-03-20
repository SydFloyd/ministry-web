import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { createNewsItem } from "@/lib/news";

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

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session || session.approvalStatus !== "approved" || session.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const publishNow = String(formData.get("publishNow") ?? "") === "on";
  const redirectTo = resolveAdminPath(String(formData.get("redirectTo") ?? "/admin"));

  if (!title || !body) {
    return redirectToAdmin(request, "error", "news_missing_fields", redirectTo);
  }

  if (title.length > 180) {
    return redirectToAdmin(request, "error", "news_title_too_long", redirectTo);
  }

  if (summary.length > 320) {
    return redirectToAdmin(request, "error", "news_summary_too_long", redirectTo);
  }

  try {
    await createNewsItem({
      title,
      summary: summary || null,
      body,
      publishNow,
      createdBy: session.memberId,
    });
    return redirectToAdmin(request, "notice", "news_created", redirectTo);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToAdmin(request, "error", "database_unavailable", redirectTo);
    }

    return redirectToAdmin(request, "error", "news_create_failed", redirectTo);
  }
}
