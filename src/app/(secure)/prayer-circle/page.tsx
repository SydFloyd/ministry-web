import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listPublishedPrayerCirclePosts } from "@/lib/prayer-circle";

export const metadata: Metadata = {
  title: "Prayer Circle",
};

type PrayerCirclePageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const prayerCircleErrorMessages: Record<string, string> = {
  prayer_circle_invalid_post_id: "Post ID was invalid.",
  prayer_circle_post_not_found: "That prayer focus post could not be found.",
  prayer_circle_reaction_failed: "Could not save your prayer participation.",
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const prayerCircleNoticeMessages: Record<string, string> = {
  prayer_circle_marked: "Thank you. Your participation in prayer has been recorded.",
  prayer_circle_already_marked: "You already marked participation for this prayer focus.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function PrayerCirclePage({ searchParams }: PrayerCirclePageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const posts = await listPublishedPrayerCirclePosts(session.memberId, 60);
  const errorMessage = params.error ? prayerCircleErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? prayerCircleNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Prayer Circle</h1>
          <p className="muted">
            Leadership can post active prayer focuses, and members can mark when they have prayed.
          </p>
        </section>

        <section className="panel">
          <h2>Prayer Focus Feed</h2>
          {posts === null ? (
            <p className="muted">
              Database not configured yet. Set `DATABASE_URL` to view prayer focus posts.
            </p>
          ) : posts.length === 0 ? (
            <p className="muted">No prayer focus posts have been published yet.</p>
          ) : (
            <ul className="inline-list">
              {posts.map((post) => (
                <li key={post.id}>
                  <h3>{post.title}</h3>
                  <div className="muted">
                    Posted by {post.authorName} on {formatDate(post.publishedAt)}
                  </div>
                  <div className="muted">
                    Brothers marked in prayer: {post.reactionCount}
                    {post.hasReacted ? " - You have already marked this." : ""}
                  </div>

                  <ScriptureParagraphs
                    text={post.body}
                    className="text-block"
                    paragraphClassName="text-block-paragraph"
                  />

                  {isAdmin ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "prayer-circle",
                          itemId: post.id,
                          returnTo: "/prayer-circle",
                        })}
                      >
                        Edit Post
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "prayer-circle",
                          itemId: post.id,
                          returnTo: "/prayer-circle",
                        })}
                      >
                        Delete Post
                      </Link>
                    </div>
                  ) : null}

                  <form className="auth-form" action="/api/prayer-circle/react" method="post">
                    <input type="hidden" name="postId" value={post.id} />
                    <button
                      className={post.hasReacted ? "button secondary" : "button primary"}
                      type="submit"
                    >
                      {post.hasReacted ? "Participation Marked" : "I Prayed"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
