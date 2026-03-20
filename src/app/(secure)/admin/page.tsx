import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireAdminSession } from "@/lib/auth/guards";
import { listPendingMembers } from "@/lib/auth/member-auth";
import { listOpenContactMessagesForAdmin } from "@/lib/contact-messages";
import { listRecentEventsForAdmin } from "@/lib/ministry-events";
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
  prayer_publish_invalid_id: "Prayer request ID is invalid for publish.",
  prayer_publish_failed: "Failed to publish prayer request.",
  contact_invalid_message_id: "Contact message ID is invalid.",
  contact_resolve_failed: "Failed to resolve contact message.",
  database_not_initialized: "Database schema is not initialized yet.",
  database_needs_migration: "Database schema is missing prayer request review columns.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const adminNoticeMessages: Record<string, string> = {
  approval_updated: "Member approval status updated.",
  member_not_found: "That member record no longer exists.",
  bootstrap_admin_created: "Admin account was created with immediate access.",
  news_created: "News item saved successfully.",
  prayer_reviewed: "Prayer request marked as reviewed.",
  prayer_already_reviewed_or_missing:
    "Prayer request was already reviewed or no longer exists.",
  prayer_request_published: "Prayer request was published to Prayer Circle.",
  contact_resolved: "Contact message marked as resolved.",
  contact_already_resolved_or_missing:
    "Contact message was already resolved or no longer exists.",
};

type AdminCreateAction = {
  href: string;
  title: string;
  summary: string;
};

const adminCreateActionRows: AdminCreateAction[][] = [
  [
    {
      href: "/admin/create/news",
      title: "Create News Item",
      summary: "Publish ministry updates for all approved members.",
    },
    {
      href: "/admin/create/bible-trivia",
      title: "Create Bible Trivia",
      summary: "Publish trivia with 1-10 questions using text, number, or Bible-book answers.",
    },
  ],
  [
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
      href: "/admin/create/encouragement-wall",
      title: "Create Encouragement Wall Post",
      summary: "Draft encouragement wall posts and future polls.",
    },
  ],
  [
    {
      href: "/admin/create/events",
      title: "Create Event",
      summary: "Publish events for both Calendar and Upcoming Events pages.",
    },
    {
      href: "/admin/create/birthdays-anniversaries",
      title: "Create Birthday/Anniversary Post",
      summary: "Prepare a celebration post for ministry milestones.",
    },
  ],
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
  const [pendingMembers, publishedNews, pendingPrayerRequests, openContactMessages, recentEvents] =
    await Promise.all([
      listPendingMembers(100),
      listPublishedNews(12),
      listPendingPrayerRequestsForAdmin(150),
      listOpenContactMessagesForAdmin(120),
      listRecentEventsForAdmin(24),
    ]);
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
          <h1>Admin Dashboard</h1>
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
          <div className="admin-create-grid">
            {adminCreateActionRows.map((row, rowIndex) => (
              <div
                className={`admin-create-row ${row.length === 3 ? "three-column" : "two-column"}`}
                key={`admin-create-row-${rowIndex + 1}`}
              >
                {row.map((action) => (
                  <article className="feature-card" key={action.href}>
                    <h3>
                      <Link className="feature-title-link" href={action.href}>
                        {action.title}
                      </Link>
                    </h3>
                    <p className="muted">{action.summary}</p>
                  </article>
                ))}
              </div>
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
                      action={`/api/admin/prayer-requests/${request.id}/publish`}
                      method="post"
                    >
                      <button className="button primary" type="submit">
                        Publish As Prayer Post
                      </button>
                    </form>
                    <form
                      action={`/api/admin/prayer-requests/${request.id}/review`}
                      method="post"
                    >
                      <button className="button secondary" type="submit">
                        Mark Reviewed
                      </button>
                    </form>
                    <Link
                      className="button secondary"
                      href={getAdminEditHref({
                        contentType: "prayer-requests",
                        itemId: request.id,
                        returnTo: "/admin",
                      })}
                    >
                      Edit Request
                    </Link>
                    <Link
                      className="button danger"
                      href={getAdminDeleteHref({
                        contentType: "prayer-requests",
                        itemId: request.id,
                        returnTo: "/admin",
                      })}
                    >
                      Delete Request
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Open Contact Messages</h2>
          {openContactMessages === null ? (
            <p className="muted">Database not configured yet.</p>
          ) : openContactMessages.length === 0 ? (
            <p className="muted">No open contact messages.</p>
          ) : (
            <ul className="inline-list">
              {openContactMessages.map((message) => (
                <li key={message.id}>
                  <strong>{message.subject}</strong>
                  <div className="muted">
                    {message.senderName} ({message.senderEmail})
                  </div>
                  <div className="muted">Category: {message.category}</div>
                  <div className="muted">Submitted: {formatDate(message.createdAt)}</div>
                  <ScriptureParagraphs
                    text={message.messageText}
                    className="text-block"
                    paragraphClassName="text-block-paragraph"
                  />
                  <div className="action-row">
                    <form action={`/api/admin/contact/${message.id}/resolve`} method="post">
                      <button className="button primary" type="submit">
                        Mark Resolved
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Recent Event Entries</h2>
          {recentEvents === null ? (
            <p className="muted">Database not configured yet.</p>
          ) : recentEvents.length === 0 ? (
            <p className="muted">No events published yet.</p>
          ) : (
            <ul className="inline-list">
              {recentEvents.map((event) => (
                <li key={event.id}>
                  <strong>{event.title}</strong>
                  <div className="muted">Category: {event.category}</div>
                  <div className="muted">Starts: {formatDate(event.startsAt)}</div>
                  {event.endsAt ? <div className="muted">Ends: {formatDate(event.endsAt)}</div> : null}
                  <div className="muted">
                    Visibility: {event.isPublic ? "Visible to members" : "Hidden from members"}
                  </div>
                  <div className="action-row">
                    <Link
                      className="button secondary"
                      href={getAdminEditHref({
                        contentType: "events",
                        itemId: event.id,
                        returnTo: "/admin",
                      })}
                    >
                      Edit Event
                    </Link>
                    <Link
                      className="button danger"
                      href={getAdminDeleteHref({
                        contentType: "events",
                        itemId: event.id,
                        returnTo: "/admin",
                      })}
                    >
                      Delete Event
                    </Link>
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
                  <div className="action-row">
                    <Link
                      className="button secondary"
                      href={getAdminEditHref({
                        contentType: "news",
                        itemId: item.id,
                        returnTo: "/admin",
                      })}
                    >
                      Edit News Item
                    </Link>
                    <Link
                      className="button danger"
                      href={getAdminDeleteHref({
                        contentType: "news",
                        itemId: item.id,
                        returnTo: "/admin",
                      })}
                    >
                      Delete News Item
                    </Link>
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
