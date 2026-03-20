import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { requireAdminSession } from "@/lib/auth/guards";
import {
  listContactMessagesForAdmin,
  type ContactMessageStatus,
} from "@/lib/contact-messages";

export const metadata: Metadata = {
  title: "Admin Contact History",
};

type AdminContactHistoryPageProps = {
  searchParams: Promise<{
    status?: string;
    error?: string;
    notice?: string;
  }>;
};

const contactErrorMessages: Record<string, string> = {
  contact_invalid_message_id: "Contact message ID is invalid.",
  contact_resolve_failed: "Could not resolve contact message. Please retry.",
  database_unavailable: "Database is unavailable. Check DATABASE_URL.",
  database_not_initialized: "Database schema is not initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const contactNoticeMessages: Record<string, string> = {
  contact_resolved: "Contact message marked as resolved.",
  contact_already_resolved_or_missing:
    "Contact message was already resolved or no longer exists.",
};

function isStatusFilter(value: string): value is ContactMessageStatus | "all" {
  return value === "all" || value === "open" || value === "resolved";
}

function normalizeStatusFilter(value: string | undefined): ContactMessageStatus | "all" {
  if (!value) {
    return "all";
  }

  const normalized = value.trim().toLowerCase();
  return isStatusFilter(normalized) ? normalized : "all";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatStatusLabel(value: ContactMessageStatus) {
  return value === "resolved" ? "Resolved" : "Open";
}

export default async function AdminContactHistoryPage({
  searchParams,
}: AdminContactHistoryPageProps) {
  await requireAdminSession();
  const params = await searchParams;
  const status = normalizeStatusFilter(params.status);
  const contactMessages = await listContactMessagesForAdmin(400, status);
  const errorMessage = params.error ? contactErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? contactNoticeMessages[params.notice] : null;
  const returnTo = `/admin/contact?status=${status}`;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? <section className="panel auth-alert notice">{noticeMessage}</section> : null}

        <section>
          <h1>Admin Contact History</h1>
          <p className="muted">
            Review open and resolved contact submissions with full ministry history.
          </p>
          <div className="action-row">
            <Link className="button secondary" href="/admin">
              Back To Admin Dashboard
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>Filter</h2>
          <div className="action-row">
            <Link
              className={`button secondary${status === "all" ? " is-selected" : ""}`}
              href="/admin/contact?status=all"
            >
              All
            </Link>
            <Link
              className={`button secondary${status === "open" ? " is-selected" : ""}`}
              href="/admin/contact?status=open"
            >
              Open
            </Link>
            <Link
              className={`button secondary${status === "resolved" ? " is-selected" : ""}`}
              href="/admin/contact?status=resolved"
            >
              Resolved
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>Messages</h2>
          {contactMessages === null ? (
            <p className="muted">Database not configured yet.</p>
          ) : contactMessages.length === 0 ? (
            <p className="muted">No contact messages found for this filter.</p>
          ) : (
            <ul className="inline-list">
              {contactMessages.map((message) => (
                <li key={message.id}>
                  <strong>{message.subject}</strong>
                  <div className="muted">
                    {message.senderName} ({message.senderEmail})
                  </div>
                  <div className="muted">Category: {message.category}</div>
                  <div className="muted">Status: {formatStatusLabel(message.status)}</div>
                  <div className="muted">Submitted: {formatDate(message.createdAt)}</div>
                  {message.resolvedAt ? (
                    <div className="muted">Resolved: {formatDate(message.resolvedAt)}</div>
                  ) : null}
                  <ScriptureParagraphs
                    text={message.messageText}
                    className="text-block"
                    paragraphClassName="text-block-paragraph"
                  />

                  {message.status === "open" ? (
                    <div className="action-row">
                      <form
                        action={`/api/admin/contact/${message.id}/resolve?redirectTo=${encodeURIComponent(returnTo)}`}
                        method="post"
                      >
                        <button className="button primary" type="submit">
                          Mark Resolved
                        </button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
