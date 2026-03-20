import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { requireAdminSession } from "@/lib/auth/guards";
import {
  listRecentMemberAdminActions,
  listRecentMemberNameChanges,
} from "@/lib/auth/member-auth";

export const metadata: Metadata = {
  title: "Audit and Safety",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatMemberActionLabel(actionType: string, previousValue: string | null, newValue: string | null) {
  const previous = previousValue ?? "unknown";
  const next = newValue ?? "unknown";

  if (actionType === "role") {
    return `Role: ${previous} -> ${next}`;
  }

  return `Access: ${previous} -> ${next}`;
}

function formatNameChangeLabel(previousValue: string | null, newValue: string | null) {
  const previous = previousValue?.trim() ? previousValue : "(blank)";
  const next = newValue?.trim() ? newValue : "(blank)";
  return `Name: ${previous} -> ${next}`;
}

function formatChangeSourceLabel(value: "self_service" | "admin_update" | "system") {
  if (value === "admin_update") {
    return "Admin Update";
  }

  if (value === "system") {
    return "System";
  }

  return "Self Service";
}

export default async function AdminAuditPage() {
  await requireAdminSession();
  const [memberNameChanges, memberAdminActions] = await Promise.all([
    listRecentMemberNameChanges(200),
    listRecentMemberAdminActions(200),
  ]);

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section>
          <h1>Audit And Safety</h1>
          <p className="muted">Visibility into who changed what, and when.</p>
          <div className="action-row">
            <Link className="button secondary" href="/admin">
              Back To Admin Dashboard
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>Name Change History</h2>
          {memberNameChanges === null ? (
            <p className="muted">
              Database is not configured. Set `DATABASE_URL` to view name-change history.
            </p>
          ) : memberNameChanges.length === 0 ? (
            <p className="muted">No member name changes have been recorded yet.</p>
          ) : (
            <ul className="inline-list">
              {memberNameChanges.map((change) => (
                <li key={change.id}>
                  <strong>{change.targetFullName ?? change.targetEmail ?? "Unknown Member"}</strong>
                  <div className="muted">
                    {formatNameChangeLabel(change.previousFullName, change.newFullName)}
                  </div>
                  <div className="muted">
                    By {change.actorFullName ?? change.actorEmail ?? "Unknown Actor"} via{" "}
                    {formatChangeSourceLabel(change.changeSource)} on {formatDate(change.changedAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Role And Access History</h2>
          {memberAdminActions === null ? (
            <p className="muted">
              Database is not configured. Set `DATABASE_URL` to view member access history.
            </p>
          ) : memberAdminActions.length === 0 ? (
            <p className="muted">No role or access changes have been recorded yet.</p>
          ) : (
            <ul className="inline-list">
              {memberAdminActions.map((action) => (
                <li key={action.id}>
                  <strong>{action.targetFullName ?? action.targetEmail ?? "Unknown Member"}</strong>
                  <div className="muted">
                    {formatMemberActionLabel(action.actionType, action.previousValue, action.newValue)}
                  </div>
                  <div className="muted">
                    By {action.actorFullName ?? action.actorEmail ?? "Unknown Admin"} on{" "}
                    {formatDate(action.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
