import { NextRequest, NextResponse } from "next/server";
import { createMemberWithPassword } from "@/lib/auth/member-auth";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseBirthDate(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (!DATE_PATTERN.test(trimmed)) {
    return "INVALID";
  }

  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return "INVALID";
  }

  if (parsed.toISOString().slice(0, 10) !== trimmed) {
    return "INVALID";
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (trimmed > todayIso) {
    return "INVALID";
  }

  return trimmed;
}

function redirectWithCode(request: NextRequest, code: string) {
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("error", code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return redirectWithCode(request, "database_unavailable");
  }

  const formData = await request.formData();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const birthDateInput = String(formData.get("birthDate") ?? "");

  if (!email || !password) {
    return redirectWithCode(request, "missing_signup_fields");
  }

  if (!EMAIL_PATTERN.test(email)) {
    return redirectWithCode(request, "invalid_email");
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return redirectWithCode(request, "password_too_short");
  }

  if (password !== confirmPassword) {
    return redirectWithCode(request, "password_mismatch");
  }

  if (fullName.length > 120) {
    return redirectWithCode(request, "name_too_long");
  }

  const birthDate = parseBirthDate(birthDateInput);
  if (birthDate === "INVALID") {
    return redirectWithCode(request, "invalid_birth_date");
  }

  const passwordHash = await hashPassword(password);

  try {
    const member = await createMemberWithPassword({
      email,
      fullName: fullName || null,
      birthDate,
      passwordHash,
    });

    let token = "";
    try {
      token = await createSessionToken({
        memberId: member.id,
        email: member.email,
        fullName: member.fullName,
        role: member.role,
        approvalStatus: member.approvalStatus,
      });
    } catch {
      return redirectWithCode(request, "auth_config_error");
    }

    const destination =
      member.approvalStatus === "approved" && member.role === "admin"
        ? "/admin?notice=bootstrap_admin_created"
        : "/pending-approval?notice=signup_submitted";

    const response = NextResponse.redirect(new URL(destination, request.url), {
      status: 303,
    });
    setSessionCookie(response, token);
    return response;
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);
    if (postgresCode === "42P01") {
      return redirectWithCode(request, "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectWithCode(request, "database_permission_denied");
    }

    if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") {
      return redirectWithCode(request, "email_exists");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectWithCode(request, "database_unavailable");
    }

    return redirectWithCode(request, "signup_failed");
  }
}
