import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";
import { createContactMessage, isContactMessageCategory } from "@/lib/contact-messages";

const MAX_SUBJECT_LENGTH = 180;
const MAX_MESSAGE_LENGTH = 4000;

function redirectToContact(request: NextRequest, key: "error" | "notice", code: string) {
  const url = new URL("/contact", request.url);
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
  const categoryInput = String(formData.get("category") ?? "").trim().toLowerCase();
  const subject = String(formData.get("subject") ?? "").trim();
  const messageText = String(formData.get("messageText") ?? "").trim();

  if (!isContactMessageCategory(categoryInput)) {
    return redirectToContact(request, "error", "contact_invalid_category");
  }

  if (!subject || !messageText) {
    return redirectToContact(request, "error", "contact_missing_fields");
  }

  if (subject.length > MAX_SUBJECT_LENGTH) {
    return redirectToContact(request, "error", "contact_subject_too_long");
  }

  if (messageText.length > MAX_MESSAGE_LENGTH) {
    return redirectToContact(request, "error", "contact_message_too_long");
  }

  try {
    await createContactMessage({
      memberId: session.memberId,
      senderName: session.fullName ?? session.email,
      senderEmail: session.email,
      category: categoryInput,
      subject,
      messageText,
    });

    return redirectToContact(request, "notice", "contact_submitted");
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToContact(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToContact(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToContact(request, "error", "database_unavailable");
    }

    return redirectToContact(request, "error", "contact_submit_failed");
  }
}

