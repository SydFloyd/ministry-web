import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { requireSession } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Account Settings",
};

type AccountPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const accountErrorMessages: Record<string, string> = {
  name_too_long: "Name must be 120 characters or fewer.",
  member_not_found: "Could not find your account record.",
  auth_config_error: "Session configuration is invalid.",
  database_unavailable: "Database is not available right now.",
  database_not_initialized: "Database schema is not initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
  account_update_failed: "Failed to update account settings. Please try again.",
};

const accountNoticeMessages: Record<string, string> = {
  account_updated: "Account settings updated.",
};

function formatRole(role: "member" | "admin") {
  return role === "admin" ? "Admin" : "Member";
}

function formatApprovalStatus(status: "pending" | "approved" | "rejected") {
  if (status === "approved") {
    return "Approved";
  }

  if (status === "pending") {
    return "Pending Approval";
  }

  return "Rejected";
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const session = await requireSession();
  const params = await searchParams;
  const errorMessage = params.error ? accountErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? accountNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell narrow">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Account Settings</h1>
          <p className="muted">Manage your profile details for ministry participation.</p>

          <ul className="inline-list">
            <li>
              <strong>Email:</strong> {session.email}
            </li>
            <li>
              <strong>Role:</strong> {formatRole(session.role)}
            </li>
            <li>
              <strong>Access Status:</strong> {formatApprovalStatus(session.approvalStatus)}
            </li>
          </ul>
        </section>

        <section className="panel">
          <h2>Profile</h2>
          <p className="muted">
            Update your name as it appears across member-facing pages and prayer requests.
          </p>

          <form className="auth-form" action="/api/account/update" method="post">
            <label className="auth-label" htmlFor="account-full-name">
              Full Name
            </label>
            <input
              className="auth-input"
              id="account-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              maxLength={120}
              defaultValue={session.fullName ?? ""}
            />

            <button className="button primary" type="submit">
              Save Account Settings
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
