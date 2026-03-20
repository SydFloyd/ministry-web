import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { requireApprovedSession } from "@/lib/auth/guards";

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
  prayer_submitted: "Prayer request submitted successfully. Leadership has been notified privately.",
};

export default async function PrayerRequestsPage({ searchParams }: PrayerRequestsPageProps) {
  const session = await requireApprovedSession();
  const params = await searchParams;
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
            Share your request with ministry leadership. Requests are private by default and are
            not shown to other members unless leadership publishes a prayer post.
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
      </main>
    </div>
  );
}
