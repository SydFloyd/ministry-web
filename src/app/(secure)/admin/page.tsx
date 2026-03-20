import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { requireAdminSession } from "@/lib/auth/guards";
import { listPendingMembers } from "@/lib/auth/member-auth";
import { listPublishedNews } from "@/lib/news";
import { listPendingPrayerRequestsForAdmin } from "@/lib/prayer-requests";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

type AdminPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const adminErrorMessages: Record<string, string> = {
  invalid_approval_status: "Requested approval status was invalid.",
  database_unavailable: "Database is unavailable. Check DATABASE_URL.",
  approval_update_failed: "Could not update approval status. Please retry.",
  news_missing_fields: "News title and body are required.",
  news_title_too_long: "News title cannot exceed 180 characters.",
  news_summary_too_long: "News summary cannot exceed 320 characters.",
  news_create_failed: "Failed to publish news item.",
  prayer_review_invalid_id: "Prayer request ID is invalid.",
  prayer_review_failed: "Failed to mark prayer request as reviewed.",
  database_not_initialized: "Database schema is not initialized yet.",
  database_needs_migration: "Database schema is missing prayer request review columns.",
};

const adminNoticeMessages: Record<string, string> = {
  approval_updated: "Member approval status updated.",
  member_not_found: "That member record no longer exists.",
  bootstrap_admin_created: "Admin account was created with immediate access.",
  news_created: "News item saved successfully.",
  prayer_reviewed: "Prayer request marked as reviewed.",
  prayer_already_reviewed_or_missing:
    "Prayer request was already reviewed or no longer exists.",
};

const adminCreateActions = [
  {
    href: "/admin/create/news",
    title: "Create News Item",
    summary: "Publish ministry updates for all approved members.",
  },
  {
    href: "/admin/create/prayer-circle",
    title: "Create Prayer Request Post",
    summary: "Publish a ministry-wide prayer focus post.",
  },
  {
    href: "/admin/create/praise",
    title: "Create Praise Post",
    summary: "Share answered-prayer testimonies with the brotherhood.",
  },
  {
    href: "/admin/create/bible-trivia",
    title: "Create Bible Trivia",
    summary: "Publish trivia with 1-10 questions using text, number, or Bible-book answers.",
  },
  {
    href: "/admin/create/encouragement-wall",
    title: "Create Encouragement Wall Post",
    summary: "Draft encouragement wall posts and future polls.",
  },
  {
    href: "/admin/create/birthdays-anniversaries",
    title: "Create Birthday/Anniversary Post",
    summary: "Prepare a celebration post for ministry milestones.",
  },
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const session = await requireAdminSession();
  const params = await searchParams;
  const pendingMembers = await listPendingMembers(100);
  const publishedNews = await listPublishedNews(12);
  const pendingPrayerRequests = await listPendingPrayerRequestsForAdmin(150);
  const errorMessage = params.error ? adminErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? adminNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Admin Dashboard Scaffold</h1>
          <p className="muted">
            This route is protected for approved admins and is the control center for approvals,
            moderation, and publishing.
          </p>
          <p className="muted">Signed in as {session?.fullName ?? session?.email ?? "admin"}.</p>

          <ul className="inline-list">
            <li>Review new signup requests and set approval status.</li>
            <li>Moderate prayer requests and encouragement comments.</li>
            <li>Use the create hub to scaffold and publish ministry content.</li>
            <li>Members can view published content, while admins can edit it.</li>
          </ul>
        </section>

        <section className="panel">
          <h2>Create Content Hub</h2>
          <p className="muted">Choose a content type to open its admin composer.</p>
          <div className="feature-grid">
            {adminCreateActions.map((action) => (
              <article className="feature-card" key={action.href}>
                <h3>{action.title}</h3>
                <p className="muted">{action.summary}</p>
                <div className="action-row">
                  <Link className="button secondary" href={action.href}>
                    Open Composer
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>Pending Membership Approvals</h2>
          {pendingMembers === null ? (
            <p className="muted">
              Database is not configured. Set `DATABASE_URL` to manage approvals.
            </p>
          ) : pendingMembers.length === 0 ? (
            <p className="muted">No pending signup requests.</p>
          ) : (
            <ul className="inline-list">
              {pendingMembers.map((member) => (
                <li key={member.id}>
                  <strong>{member.fullName ?? "Unnamed Member"}</strong> ({member.email})
                  <div className="muted">Requested: {formatDate(member.createdAt)}</div>
                  <div className="action-row">
                    <form action={`/api/admin/members/${member.id}/approval`} method="post">
                      <input type="hidden" name="status" value="approved" />
                      <button className="button primary" type="submit">
                        Approve
                      </button>
                    </form>
                    <form action={`/api/admin/members/${member.id}/approval`} method="post">
                      <input type="hidden" name="status" value="rejected" />
                      <button className="button secondary" type="submit">
                        Reject
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Prayer Requests Pending Review</h2>
          {pendingPrayerRequests === null ? (
            <p className="muted">
              Database is not configured. Set `DATABASE_URL` to manage prayer requests.
            </p>
          ) : pendingPrayerRequests.length === 0 ? (
            <p className="muted">No prayer requests pending review.</p>
          ) : (
            <ul className="inline-list">
              {pendingPrayerRequests.map((request) => (
                <li key={request.id}>
                  <strong>
                    {request.isAnonymous
                      ? "Anonymous Brother"
                      : request.displayName ?? "Brother in Christ"}
                  </strong>
                  <div className="muted">Submitted: {formatDate(request.createdAt)}</div>
                  <ScriptureParagraphs
                    text={request.requestText}
                    className="text-block"
                    paragraphClassName="text-block-paragraph"
                  />
                  <div className="action-row">
                    <form
                      action={`/api/admin/prayer-requests/${request.id}/review`}
                      method="post"
                    >
                      <button className="button primary" type="submit">
                        Mark Reviewed
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Published News Preview</h2>
          {publishedNews === null ? (
            <p className="muted">Database not configured yet.</p>
          ) : publishedNews.length === 0 ? (
            <p className="muted">No published news yet.</p>
          ) : (
            <ul className="inline-list">
              {publishedNews.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}</strong>
                  {item.summary ? (
                    <ScriptureParagraphs
                      text={item.summary}
                      className="text-block"
                      paragraphClassName="text-block-paragraph"
                    />
                  ) : null}
                  <ScriptureParagraphs
                    text={item.body}
                    className="text-block muted"
                    paragraphClassName="text-block-paragraph"
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
