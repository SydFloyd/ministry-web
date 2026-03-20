import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listPublishedEncouragementPosts } from "@/lib/encouragement-wall";

export const metadata: Metadata = {
  title: "Encouragement Wall",
};

type EncouragementWallPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const encouragementErrorMessages: Record<string, string> = {
  encouragement_invalid_post_id: "Post ID was invalid.",
  encouragement_post_not_found: "That post could not be found.",
  encouragement_comment_missing_text: "Please enter a comment before submitting.",
  encouragement_comment_too_long: "Comment is too long (max 1200 characters).",
  encouragement_comment_failed: "Could not save your comment. Please try again.",
  encouragement_vote_invalid_selection: "Please choose a valid poll option.",
  encouragement_vote_failed: "Could not save your vote. Please try again.",
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const encouragementNoticeMessages: Record<string, string> = {
  encouragement_comment_added: "Comment posted to the encouragement wall.",
  encouragement_vote_saved: "Poll vote saved.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function EncouragementWallPage({
  searchParams,
}: EncouragementWallPageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const posts = await listPublishedEncouragementPosts(session.memberId, 50);
  const errorMessage = params.error ? encouragementErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? encouragementNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Encouragement Wall</h1>
          <p className="muted">
            Leadership posts encouragement and the brotherhood responds through comments and polls.
          </p>
        </section>

        <section className="panel">
          <h2>Wall Feed</h2>
          {posts === null ? (
            <p className="muted">
              Database not configured yet. Set `DATABASE_URL` to view the wall feed.
            </p>
          ) : posts.length === 0 ? (
            <p className="muted">No encouragement posts have been published yet.</p>
          ) : (
            <ul className="inline-list">
              {posts.map((post) => (
                (() => {
                  const poll = post.poll;

                  return (
                    <li key={post.id}>
                      <h3>{post.title}</h3>
                      <div className="muted">
                        Posted by {post.authorName} on {formatDate(post.publishedAt ?? post.createdAt)}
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
                              contentType: "encouragement-wall",
                              itemId: post.id,
                              returnTo: "/encouragement-wall",
                            })}
                          >
                            Edit Post
                          </Link>
                          <Link
                            className="button danger"
                            href={getAdminDeleteHref({
                              contentType: "encouragement-wall",
                              itemId: post.id,
                              returnTo: "/encouragement-wall",
                            })}
                          >
                            Delete Post
                          </Link>
                        </div>
                      ) : null}

                      {poll ? (
                        <section className="panel">
                          <h3>Poll</h3>
                          <p className="muted">{poll.question}</p>
                          <p className="muted">
                            Total votes: {poll.totalVotes}
                            {poll.memberVotedOptionId
                              ? " - Your vote is saved."
                              : " - You have not voted yet."}
                          </p>

                          <form
                            className="auth-form"
                            action="/api/encouragement-wall/vote"
                            method="post"
                          >
                            <input type="hidden" name="pollId" value={poll.id} />
                            {poll.options.map((option, optionIndex) => (
                              <label className="auth-checkbox" key={option.id}>
                                <input
                                  defaultChecked={poll.memberVotedOptionId === option.id}
                                  name="optionId"
                                  required={poll.memberVotedOptionId === null && optionIndex === 0}
                                  type="radio"
                                  value={option.id}
                                />
                                {option.label} ({option.voteCount})
                              </label>
                            ))}

                            <button className="button secondary" type="submit">
                              Save Poll Vote
                            </button>
                          </form>
                        </section>
                      ) : null}

                      <section className="panel">
                        <h3>Comments ({post.commentCount})</h3>
                        {post.comments.length === 0 ? (
                          <p className="muted">
                            No comments yet. Be the first to encourage a brother.
                          </p>
                        ) : (
                          <ul className="inline-list">
                            {post.comments.map((comment) => (
                              <li key={comment.id}>
                                <strong>{comment.displayName}</strong>
                                <div className="muted">{formatDate(comment.createdAt)}</div>
                                <ScriptureParagraphs
                                  text={comment.commentText}
                                  className="text-block"
                                  paragraphClassName="text-block-paragraph"
                                />
                              </li>
                            ))}
                          </ul>
                        )}

                        <form className="auth-form" action="/api/encouragement-wall/comment" method="post">
                          <input type="hidden" name="postId" value={post.id} />
                          <label className="auth-label" htmlFor={`comment-${post.id}`}>
                            Add Comment
                          </label>
                          <textarea
                            className="auth-input auth-textarea"
                            id={`comment-${post.id}`}
                            maxLength={1200}
                            name="commentText"
                            rows={3}
                            required
                          />
                          <button className="button primary" type="submit">
                            Post Comment
                          </button>
                        </form>
                      </section>
                    </li>
                  );
                })()
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
