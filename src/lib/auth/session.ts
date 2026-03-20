import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  type ApprovalStatus,
  isApprovalStatus,
  isMemberRole,
  type MemberRole,
} from "@/lib/auth/constants";

const issuer = "anointed-men-ministries";
const audience = "anointed-men-web";

type SessionInput = {
  memberId: string;
  email: string;
  fullName: string | null;
  role: MemberRole;
  approvalStatus: ApprovalStatus;
};

export type SessionClaims = {
  memberId: string;
  email: string;
  fullName: string | null;
  role: MemberRole;
  approvalStatus: ApprovalStatus;
};

function getSessionSecret() {
  const configuredSecret = process.env.AUTH_SESSION_SECRET;
  const fallbackSecret =
    process.env.NODE_ENV === "production"
      ? undefined
      : "local-dev-session-secret-change-me-at-least-32-chars";
  const secret = configuredSecret ?? fallbackSecret;

  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SESSION_SECRET must be configured with at least 32 characters.",
    );
  }

  return new TextEncoder().encode(secret);
}

export async function createSessionToken(input: SessionInput) {
  const secret = getSessionSecret();

  return new SignJWT({
    email: input.email,
    fullName: input.fullName,
    role: input.role,
    approvalStatus: input.approvalStatus,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(input.memberId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secret);
}

function mapVerifiedPayload(payload: Record<string, unknown>) {
  const subject = typeof payload.sub === "string" ? payload.sub : "";
  const email = typeof payload.email === "string" ? payload.email : "";
  const fullName = typeof payload.fullName === "string" ? payload.fullName : null;
  const role = typeof payload.role === "string" ? payload.role : undefined;
  const approvalStatus =
    typeof payload.approvalStatus === "string" ? payload.approvalStatus : undefined;

  if (!subject || !email || !isMemberRole(role) || !isApprovalStatus(approvalStatus)) {
    return null;
  }

  return {
    memberId: subject,
    email,
    fullName,
    role,
    approvalStatus,
  } satisfies SessionClaims;
}

export async function verifySessionToken(token: string) {
  try {
    const secret = getSessionSecret();
    const { payload } = await jwtVerify(token, secret, {
      issuer,
      audience,
    });

    return mapVerifiedPayload(payload as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    path: "/",
    maxAge: 0,
  });
}

export async function readSessionFromRequest(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  return verifySessionToken(token);
}

export async function readSessionFromCookies() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  return verifySessionToken(token);
}
