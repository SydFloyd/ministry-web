import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listPrayerRequestsForMembers } from "@/lib/prayer-requests";

export const metadata: Metadata = {
  title: "Prayer Requests",
};

type PrayerRequestsPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const prayerErrorMessages: Record<string, string> = {
  prayer_missing_text: "Please enter a prayer request before submitting.",
  prayer_too_long: "Prayer request is too long (max 4000 characters).",
  database_unavailable: "Database is not available right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_needs_migration: "Database needs prayer request migration columns applied.",
  prayer_submit_failed: "Could not submit prayer request. Please try again.",
};

const prayerNoticeMessages: Record<string, string> = {
  prayer_submitted: "Prayer request submitted successfully.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function PrayerRequestsPage({ searchParams }: PrayerRequestsPageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const prayerRequests = await listPrayerRequestsForMembers(60);
  const errorMessage = params.error ? prayerErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? prayerNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Prayer Requests</h1>
          <p className="muted">
            Share your request with brothers in the ministry. Anonymous mode is enabled by default
            for safety.
          </p>
          <p className="muted">Signed in as {session.fullName ?? session.email}.</p>

          <form className="auth-form" action="/api/prayer-requests/create" method="post">
            <label className="auth-label" htmlFor="prayer-request-text">
              Prayer Request
            </label>
            <textarea
              className="auth-input auth-textarea"
              id="prayer-request-text"
              name="requestText"
              rows={5}
              maxLength={4000}
              required
            />

            <label className="auth-checkbox">
              <input defaultChecked name="isAnonymous" type="checkbox" />
              Keep this prayer request anonymous
            </label>

            <button className="button primary" type="submit">
              Submit Prayer Request
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Community Prayer Wall</h2>
          {prayerRequests === null ? (
            <p className="muted">
              Database not configured yet. Set `DATABASE_URL` to submit and view requests.
            </p>
          ) : prayerRequests.length === 0 ? (
            <p className="muted">No prayer requests submitted yet.</p>
          ) : (
            <ul className="inline-list">
              {prayerRequests.map((request) => (
                <li key={request.id}>
                  <strong>
                    {request.isAnonymous
                      ? "Anonymous Brother"
                      : request.displayName ?? "Brother in Christ"}
                  </strong>
                  <div className="muted">Submitted: {formatDate(request.createdAt)}</div>
                  <div className="muted">
                    {request.reviewedAt ? "Reviewed by leadership" : "Awaiting leadership review"}
                  </div>
                  <ScriptureParagraphs
                    text={request.requestText}
                    className="text-block"
                    paragraphClassName="text-block-paragraph"
                  />
                  {isAdmin ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "prayer-requests",
                          itemId: request.id,
                          returnTo: "/prayer-requests",
                        })}
                      >
                        Edit Request
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "prayer-requests",
                          itemId: request.id,
                          returnTo: "/prayer-requests",
                        })}
                      >
                        Delete Request
                      </Link>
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
