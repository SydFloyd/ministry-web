import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BibleTriviaComposerForm } from "@/components/admin/bible-trivia-composer-form";
import { SiteHeader } from "@/components/site-header";
import { requireAdminSession } from "@/lib/auth/guards";

type ContentTypeConfig = {
  title: string;
  summary: string;
  statusLabel: string;
  buildNotes: string[];
};

const contentTypeConfigs: Record<string, ContentTypeConfig> = {
  news: {
    title: "Create News Item",
    summary: "Publish ministry updates for all approved members.",
    statusLabel: "Live composer",
    buildNotes: [
      "Title, summary, and body fields are available now.",
      "Publish toggle controls immediate visibility to members.",
      "Successful publish redirects back to this composer with feedback.",
    ],
  },
  "prayer-circle": {
    title: "Create Prayer Request Post",
    summary: "Publish a ministry-wide prayer focus post for the brotherhood.",
    statusLabel: "Live composer",
    buildNotes: [
      "Admin-authored prayer focus title and body.",
      "Member prayer acknowledgements and engagement tracking.",
      "This composer publishes immediately for approved members.",
    ],
  },
  praise: {
    title: "Create Praise Post",
    summary: "Share answered-prayer testimonies and praise reports.",
    statusLabel: "Live composer",
    buildNotes: [
      "Admin-authored testimony title and story body.",
      "Member praise participation tracking.",
      "This composer publishes immediately for approved members.",
    ],
  },
  "bible-trivia": {
    title: "Create Bible Trivia",
    summary: "Publish Bible trivia with text, number, and book-of-the-Bible answers.",
    statusLabel: "Live composer",
    buildNotes: [
      "Start with one question and add/remove up to 10 questions.",
      "Each question supports text, number, or book-of-the-Bible answers.",
      "Accepted answer variants are supported for each question.",
      "Member submissions are scored in place with running success-rate bars.",
    ],
  },
  events: {
    title: "Create Event",
    summary: "Publish calendar and upcoming-events records for members.",
    statusLabel: "Live composer",
    buildNotes: [
      "Create podcast and in-person fellowship events in one workflow.",
      "Set start/end date-time with category tags.",
      "Published events appear on both Calendar and Upcoming Events pages.",
    ],
  },
  "encouragement-wall": {
    title: "Create Encouragement Wall Post",
    summary: "Publish encouragement posts and optional poll prompts.",
    statusLabel: "Live composer",
    buildNotes: [
      "Admin-authored encouragement posts.",
      "Optional single-question poll per post.",
      "Member comments and poll participation.",
    ],
  },
  "birthdays-anniversaries": {
    title: "Create Birthday and Anniversary Post",
    summary: "Publish celebration highlights for birthdays and anniversaries.",
    statusLabel: "Live composer",
    buildNotes: [
      "Add birthdays and anniversaries with month/day sorting.",
      "Optionally include year for milestone context.",
      "Visibility controls allow privacy-aware celebration records.",
    ],
  },
};

type CreateContentPageProps = {
  params: Promise<{ contentType: string }>;
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const composerErrorMessages: Record<string, string> = {
  news_missing_fields: "News title and body are required.",
  news_title_too_long: "News title cannot exceed 180 characters.",
  news_summary_too_long: "News summary cannot exceed 320 characters.",
  news_create_failed: "Failed to publish news item.",
  prayer_circle_missing_fields: "Prayer Circle title and body are required.",
  prayer_circle_title_too_long: "Prayer Circle title cannot exceed 180 characters.",
  prayer_circle_body_too_long: "Prayer Circle body is too long.",
  prayer_circle_create_failed: "Failed to publish Prayer Circle post.",
  praise_missing_fields: "Praise title and body are required.",
  praise_title_too_long: "Praise title cannot exceed 180 characters.",
  praise_body_too_long: "Praise body is too long.",
  praise_create_failed: "Failed to publish Praise post.",
  encouragement_missing_fields: "Encouragement title and body are required.",
  encouragement_title_too_long: "Encouragement title cannot exceed 180 characters.",
  encouragement_body_too_long: "Encouragement body is too long.",
  encouragement_poll_question_too_long: "Poll question cannot exceed 280 characters.",
  encouragement_poll_option_too_long: "Poll options cannot exceed 120 characters each.",
  encouragement_poll_too_many_options: "A poll can include up to 6 options.",
  encouragement_poll_needs_options:
    "If you include a poll question, please include at least 2 options.",
  encouragement_poll_missing_question:
    "If you include poll options, you must include a poll question.",
  encouragement_create_failed: "Failed to publish Encouragement post.",
  trivia_missing_title: "Trivia title is required.",
  trivia_title_too_long: "Trivia title cannot exceed 180 characters.",
  trivia_summary_too_long: "Trivia summary cannot exceed 320 characters.",
  trivia_questions_required: "Please provide at least one trivia question.",
  trivia_too_many_questions: "Trivia supports up to 10 questions per post.",
  trivia_question_missing_prompt:
    "A question has accepted answers but is missing the prompt.",
  trivia_question_prompt_too_long: "A trivia question prompt is too long.",
  trivia_question_missing_answers:
    "Each trivia question needs at least one accepted answer.",
  trivia_too_many_answers: "A trivia question has too many accepted answers.",
  trivia_invalid_answer_type: "A trivia question has an invalid answer type.",
  trivia_number_answer_invalid: "A number question has a non-numeric accepted answer.",
  trivia_book_answer_invalid: "A book question has an invalid Bible book answer.",
  trivia_answer_too_long: "One of the accepted answers is too long.",
  event_missing_fields: "Event title, category, and start date/time are required.",
  event_invalid_category: "Event category is invalid.",
  event_title_too_long: "Event title cannot exceed 180 characters.",
  event_description_too_long: "Event description is too long.",
  event_invalid_start: "Event start date/time is invalid.",
  event_invalid_end: "Event end date/time is invalid.",
  event_end_before_start: "Event end date/time cannot be before start date/time.",
  event_create_failed: "Failed to publish event.",
  celebration_missing_fields: "Display name, month, and day are required.",
  celebration_invalid_type: "Celebration type is invalid.",
  celebration_name_too_long: "Display name is too long.",
  celebration_invalid_month: "Month must be between 1 and 12.",
  celebration_invalid_day: "Day must be between 1 and 31.",
  celebration_invalid_year: "Year is invalid.",
  celebration_create_failed: "Failed to publish celebration.",
  trivia_create_failed: "Failed to publish Bible trivia.",
  database_unavailable: "Database is unavailable. Check DATABASE_URL.",
  database_not_initialized: "Database schema is not initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const composerNoticeMessages: Record<string, string> = {
  news_created: "News item saved successfully.",
  prayer_circle_created: "Prayer Circle post saved successfully.",
  praise_created: "Praise post saved successfully.",
  encouragement_created: "Encouragement post saved successfully.",
  trivia_created: "Bible trivia saved successfully.",
  event_created: "Event saved successfully.",
  celebration_created: "Celebration saved successfully.",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ contentType: string }>;
}): Promise<Metadata> {
  const { contentType } = await params;
  const config = contentTypeConfigs[contentType];

  return {
    title: config ? config.title : "Create Content",
  };
}

export default async function CreateContentPage({
  params,
  searchParams,
}: CreateContentPageProps) {
  const session = await requireAdminSession();
  const { contentType } = await params;
  const config = contentTypeConfigs[contentType];
  if (!config) {
    notFound();
  }

  const query = await searchParams;
  const errorMessage = query.error ? composerErrorMessages[query.error] : null;
  const noticeMessage = query.notice ? composerNoticeMessages[query.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell narrow">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="hero">
          <p className="eyebrow">Admin Composer</p>
          <h1>{config.title}</h1>
          <p className="lead">{config.summary}</p>
          <p className="muted">Status: {config.statusLabel}</p>
          <p className="muted">Signed in as {session.fullName ?? session.email}.</p>
          <div className="action-row">
            <Link className="button secondary" href="/admin">
              Back to Admin Dashboard
            </Link>
          </div>
        </section>

        {contentType === "news" ? (
          <section className="panel">
            <h2>News Composer</h2>
            <p className="muted">
              Admins can publish updates for members to view on their dashboard.
            </p>
            <form className="auth-form" action="/api/admin/news/create" method="post">
              <input type="hidden" name="redirectTo" value="/admin/create/news" />

              <label className="auth-label" htmlFor="news-title">
                Title
              </label>
              <input
                className="auth-input"
                id="news-title"
                name="title"
                type="text"
                maxLength={180}
                required
              />

              <label className="auth-label" htmlFor="news-summary">
                Summary
              </label>
              <input
                className="auth-input"
                id="news-summary"
                name="summary"
                type="text"
                maxLength={320}
              />

              <label className="auth-label" htmlFor="news-body">
                Body
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="news-body"
                name="body"
                rows={5}
                required
              />

              <label className="auth-checkbox">
                <input name="publishNow" type="checkbox" defaultChecked />
                Publish immediately
              </label>

              <button className="button primary" type="submit">
                Save News Item
              </button>
            </form>
          </section>
        ) : null}

        {contentType === "prayer-circle" ? (
          <section className="panel">
            <h2>Prayer Circle Composer</h2>
            <p className="muted">
              Publish a prayer focus post that members can mark when they have prayed.
            </p>
            <form className="auth-form" action="/api/admin/prayer-circle/create" method="post">
              <input type="hidden" name="redirectTo" value="/admin/create/prayer-circle" />

              <label className="auth-label" htmlFor="prayer-circle-title">
                Title
              </label>
              <input
                className="auth-input"
                id="prayer-circle-title"
                name="title"
                type="text"
                maxLength={180}
                required
              />

              <label className="auth-label" htmlFor="prayer-circle-body">
                Body
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="prayer-circle-body"
                name="body"
                rows={6}
                maxLength={5000}
                required
              />

              <button className="button primary" type="submit">
                Publish Prayer Circle Post
              </button>
            </form>
          </section>
        ) : null}

        {contentType === "praise" ? (
          <section className="panel">
            <h2>Praise Composer</h2>
            <p className="muted">
              Publish answered-prayer praise reports members can react to in unity.
            </p>
            <form className="auth-form" action="/api/admin/praise/create" method="post">
              <input type="hidden" name="redirectTo" value="/admin/create/praise" />

              <label className="auth-label" htmlFor="praise-title">
                Title
              </label>
              <input
                className="auth-input"
                id="praise-title"
                name="title"
                type="text"
                maxLength={180}
                required
              />

              <label className="auth-label" htmlFor="praise-body">
                Body
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="praise-body"
                name="body"
                rows={6}
                maxLength={5000}
                required
              />

              <button className="button primary" type="submit">
                Publish Praise Post
              </button>
            </form>
          </section>
        ) : null}

        {contentType === "encouragement-wall" ? (
          <section className="panel">
            <h2>Encouragement Composer</h2>
            <p className="muted">
              Publish encouragement content with an optional single-question poll.
            </p>
            <form className="auth-form" action="/api/admin/encouragement-wall/create" method="post">
              <input type="hidden" name="redirectTo" value="/admin/create/encouragement-wall" />

              <label className="auth-label" htmlFor="encouragement-title">
                Title
              </label>
              <input
                className="auth-input"
                id="encouragement-title"
                name="title"
                type="text"
                maxLength={180}
                required
              />

              <label className="auth-label" htmlFor="encouragement-body">
                Body
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="encouragement-body"
                name="body"
                rows={6}
                maxLength={5000}
                required
              />

              <label className="auth-label" htmlFor="encouragement-poll-question">
                Poll Question (Optional)
              </label>
              <input
                className="auth-input"
                id="encouragement-poll-question"
                name="pollQuestion"
                type="text"
                maxLength={280}
              />

              <label className="auth-label" htmlFor="encouragement-poll-options">
                Poll Options (Optional, one per line)
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="encouragement-poll-options"
                name="pollOptions"
                rows={4}
                placeholder={"Option 1\nOption 2"}
              />

              <button className="button primary" type="submit">
                Publish Encouragement Post
              </button>
            </form>
          </section>
        ) : null}

        {contentType === "bible-trivia" ? (
          <section className="panel">
            <h2>Bible Trivia Composer</h2>
            <p className="muted">
              Create Bible trivia with dynamic question cards and mixed answer types.
              Case-insensitive scoring and spelling forgiveness remain active for text answers.
            </p>
            <BibleTriviaComposerForm />
          </section>
        ) : null}

        {contentType === "events" ? (
          <section className="panel">
            <h2>Event Composer</h2>
            <p className="muted">
              Publish events for both the Calendar and Upcoming Events member pages.
            </p>
            <form className="auth-form" action="/api/admin/events/create" method="post">
              <input type="hidden" name="redirectTo" value="/admin/create/events" />

              <label className="auth-label" htmlFor="event-title">
                Title
              </label>
              <input
                className="auth-input"
                id="event-title"
                name="title"
                type="text"
                maxLength={180}
                required
              />

              <label className="auth-label" htmlFor="event-category">
                Category
              </label>
              <select className="auth-input" id="event-category" name="category" defaultValue="fellowship">
                <option value="podcast">Podcast</option>
                <option value="fellowship">Fellowship</option>
                <option value="bbq">BBQ</option>
                <option value="fishing">Fishing</option>
                <option value="camping">Camping</option>
                <option value="other">Other</option>
              </select>

              <label className="auth-label" htmlFor="event-starts-at">
                Starts At
              </label>
              <input
                className="auth-input"
                id="event-starts-at"
                name="startsAt"
                type="datetime-local"
                required
              />

              <label className="auth-label" htmlFor="event-ends-at">
                Ends At (Optional)
              </label>
              <input
                className="auth-input"
                id="event-ends-at"
                name="endsAt"
                type="datetime-local"
              />

              <label className="auth-label" htmlFor="event-description">
                Description (Optional)
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="event-description"
                name="description"
                rows={4}
                maxLength={5000}
              />

              <label className="auth-checkbox">
                <input name="isPublic" type="checkbox" defaultChecked />
                Show this event to members
              </label>

              <button className="button primary" type="submit">
                Publish Event
              </button>
            </form>
          </section>
        ) : null}

        {contentType === "birthdays-anniversaries" ? (
          <section className="panel">
            <h2>Celebration Composer</h2>
            <p className="muted">
              Add birthdays and anniversaries that appear on the celebration board.
            </p>
            <form
              className="auth-form"
              action="/api/admin/birthdays-anniversaries/create"
              method="post"
            >
              <input
                type="hidden"
                name="redirectTo"
                value="/admin/create/birthdays-anniversaries"
              />

              <label className="auth-label" htmlFor="celebration-name">
                Display Name
              </label>
              <input
                className="auth-input"
                id="celebration-name"
                name="displayName"
                type="text"
                maxLength={160}
                required
              />

              <label className="auth-label" htmlFor="celebration-type">
                Type
              </label>
              <select
                className="auth-input"
                id="celebration-type"
                name="celebrationType"
                defaultValue="birthday"
              >
                <option value="birthday">Birthday</option>
                <option value="anniversary">Anniversary</option>
              </select>

              <label className="auth-label" htmlFor="celebration-month">
                Month
              </label>
              <select className="auth-input" id="celebration-month" name="month" defaultValue="1">
                {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                  <option key={month} value={month}>
                    {month}
                  </option>
                ))}
              </select>

              <label className="auth-label" htmlFor="celebration-day">
                Day
              </label>
              <input
                className="auth-input"
                id="celebration-day"
                name="day"
                type="number"
                min={1}
                max={31}
                required
              />

              <label className="auth-label" htmlFor="celebration-year">
                Year (Optional)
              </label>
              <input
                className="auth-input"
                id="celebration-year"
                name="year"
                type="number"
                min={1900}
                max={2200}
              />

              <label className="auth-checkbox">
                <input name="isPublic" type="checkbox" defaultChecked />
                Show this celebration to members
              </label>

              <button className="button primary" type="submit">
                Save Celebration
              </button>
            </form>
          </section>
        ) : null}

        <section className="panel">
          <h2>Planned Build Notes</h2>
          <ul className="inline-list">
            {config.buildNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
