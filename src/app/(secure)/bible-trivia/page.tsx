import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { BIBLE_BOOK_NAMES, getLatestPublishedTriviaForMember } from "@/lib/bible-trivia";

export const metadata: Metadata = {
  title: "Bible Trivia",
};

type BibleTriviaPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const triviaErrorMessages: Record<string, string> = {
  trivia_invalid_post_id: "Trivia post ID was invalid.",
  trivia_no_active: "No active trivia post is available right now.",
  trivia_missing_answers: "Please answer every question before submitting.",
  trivia_answer_too_long: "One of your answers is too long.",
  trivia_submit_failed: "Could not submit trivia answers. Please try again.",
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const triviaNoticeMessages: Record<string, string> = {
  trivia_submitted: "Trivia submitted and scored successfully.",
  trivia_already_submitted: "You already completed this trivia post.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}

function formatAnswerTypeLabel(value: "text" | "number" | "book") {
  if (value === "number") {
    return "Number";
  }

  if (value === "book") {
    return "Book Of The Bible";
  }

  return "Open Ended Text";
}

export default async function BibleTriviaPage({ searchParams }: BibleTriviaPageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const trivia = await getLatestPublishedTriviaForMember(session.memberId);
  const errorMessage = params.error ? triviaErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? triviaNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Bible Trivia</h1>
          <p className="muted">
            Open-ended Bible trivia with forgiving answer matching and live running statistics.
          </p>
        </section>

        {trivia === null ? (
          <section className="panel">
            <p className="muted">
              Database not configured yet. Set `DATABASE_URL` to view and submit trivia.
            </p>
          </section>
        ) : trivia.post === null ? (
          <section className="panel">
            <h2>No Active Trivia Yet</h2>
            <p className="muted">Leadership has not published a trivia post yet.</p>
          </section>
        ) : (
          <section className="panel">
            <h2>{trivia.post.title}</h2>
            {trivia.post.summary ? <p className="muted">{trivia.post.summary}</p> : null}
            <p className="muted">
              Published {formatDate(trivia.post.publishedAt)} - Participants: {trivia.totalParticipants}
            </p>
            {isAdmin ? (
              <div className="action-row">
                <Link
                  className="button secondary"
                  href={getAdminEditHref({
                    contentType: "bible-trivia",
                    itemId: trivia.post.id,
                    returnTo: "/bible-trivia",
                  })}
                >
                  Edit Trivia Post
                </Link>
                <Link
                  className="button danger"
                  href={getAdminDeleteHref({
                    contentType: "bible-trivia",
                    itemId: trivia.post.id,
                    returnTo: "/bible-trivia",
                  })}
                >
                  Delete Trivia Post
                </Link>
              </div>
            ) : null}

            {trivia.memberSubmission ? (
              <section className="panel">
                <h3>Your Result</h3>
                <p className="muted">
                  Score: {trivia.memberSubmission.score}/{trivia.memberSubmission.totalQuestions}
                </p>
                <p className="muted">
                  Submitted {formatDate(trivia.memberSubmission.createdAt)}.
                </p>
              </section>
            ) : (
              <form className="auth-form" action="/api/bible-trivia/submit" method="post">
                <input type="hidden" name="postId" value={trivia.post.id} />
                <ul className="inline-list">
                  {trivia.questions.map((question) => (
                    <li key={question.id}>
                      <label className="auth-label" htmlFor={`answer-${question.id}`}>
                        Question {question.position}
                      </label>
                      <p className="muted">Answer Type: {formatAnswerTypeLabel(question.answerType)}</p>
                      <p>{question.prompt}</p>
                      {question.answerType === "number" ? (
                        <input
                          className="auth-input"
                          id={`answer-${question.id}`}
                          name={`answer_${question.id}`}
                          required
                          step="any"
                          type="number"
                        />
                      ) : question.answerType === "book" ? (
                        <select
                          className="auth-input"
                          id={`answer-${question.id}`}
                          name={`answer_${question.id}`}
                          defaultValue=""
                          required
                        >
                          <option disabled value="">
                            Select a Bible book
                          </option>
                          {BIBLE_BOOK_NAMES.map((book) => (
                            <option key={book} value={book}>
                              {book}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className="auth-input"
                          id={`answer-${question.id}`}
                          name={`answer_${question.id}`}
                          maxLength={400}
                          required
                          type="text"
                        />
                      )}
                    </li>
                  ))}
                </ul>
                <button className="button primary" type="submit">
                  Submit And Score Trivia
                </button>
              </form>
            )}

            {trivia.memberSubmission ? (
              <section className="panel">
                <h3>Question Results And Running Stats</h3>
                <ul className="inline-list">
                  {trivia.questions.map((question) => (
                    <li key={question.id}>
                      <strong>
                        Question {question.position}: {question.prompt}
                      </strong>
                      <p className="muted">Answer Type: {formatAnswerTypeLabel(question.answerType)}</p>

                      <p className="muted">
                        Your answer: {question.memberAnswer ?? "No answer recorded"}
                      </p>
                      <p className="muted">
                        {question.memberIsCorrect ? "Marked correct" : "Marked incorrect"}
                      </p>
                      <p className="muted">
                        Correct responses: {question.correctCount}/{trivia.totalParticipants} (
                        {formatPercent(question.successRate)})
                      </p>
                      <div className="trivia-bar" aria-hidden="true">
                        <div
                          className="trivia-bar-fill"
                          style={{ width: `${question.successRate}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="muted">
                Submit the trivia to unlock scoring and running success-rate bars.
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
