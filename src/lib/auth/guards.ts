import { redirect } from "next/navigation";
import { readSessionFromCookies } from "@/lib/auth/session";

export async function requireSession() {
  const session = await readSessionFromCookies();
  if (!session) {
    redirect("/sign-in");
  }

  return session;
}

export async function requireApprovedSession() {
  const session = await requireSession();

  if (session.approvalStatus !== "approved") {
    redirect("/pending-approval");
  }

  return session;
}

export async function requireAdminSession() {
  const session = await requireApprovedSession();
  if (session.role !== "admin") {
    redirect("/");
  }

  return session;
}
