import type { Metadata } from "next";
import Link from "next/link";
import { PraiseReactionToggle } from "@/components/praise-reaction-toggle";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listPublishedPraisePosts } from "@/lib/praise";

export const metadata: Metadata = {
  title: "Praise Reports",
};

type PraisePageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const praiseErrorMessages: Record<string, string> = {
  praise_invalid_post_id: "Post ID was invalid.",
  praise_post_not_found: "That praise report could not be found.",
  praise_reaction_failed: "Could not save your praise participation.",
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const praiseNoticeMessages: Record<string, string> = {
  praise_marked: "Thank you. Your praise participation has been recorded.",
  praise_unmarked: "Your praise participation mark was removed.",
  praise_already_marked: "You already marked participation for this praise report.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function PraisePage({ searchParams }: PraisePageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const posts = await listPublishedPraisePosts(session.memberId, 60);
  const errorMessage = params.error ? praiseErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? praiseNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Praise Reports</h1>
          <p className="muted">
            Celebrate answered prayers and mark your participation in praise with the ministry.
          </p>
        </section>

        <section className="panel">
          <h2>Praise Feed</h2>
          {posts === null ? (
            <p className="muted">
              Database not configured yet. Set `DATABASE_URL` to view praise posts.
            </p>
          ) : posts.length === 0 ? (
            <p className="muted">No praise reports have been published yet.</p>
          ) : (
            <ul className="inline-list">
              {posts.map((post) => (
                <li className="post-card" key={post.id}>
                  <div className="post-head-row">
                    <h3>{post.title}</h3>
                    {isAdmin ? (
                      <div className="post-admin-actions">
                        <Link
                          className="button secondary compact"
                          href={getAdminEditHref({
                            contentType: "praise",
                            itemId: post.id,
                            returnTo: "/praise",
                          })}
                        >
                          Edit
                        </Link>
                        <Link
                          className="button danger compact"
                          href={getAdminDeleteHref({
                            contentType: "praise",
                            itemId: post.id,
                            returnTo: "/praise",
                          })}
                        >
                          Delete
                        </Link>
                      </div>
                    ) : null}
                  </div>

                  <ScriptureParagraphs
                    text={post.body}
                    className="text-block"
                    paragraphClassName="text-block-paragraph"
                  />

                  <div className="muted">
                    Posted by {post.authorName} on {formatDate(post.publishedAt)}
                  </div>

                  <div className="post-footer">
                    <PraiseReactionToggle
                      initialHasReacted={post.hasReacted}
                      initialReactionCount={post.reactionCount}
                      postId={post.id}
                    />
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
