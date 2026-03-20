import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BibleTriviaComposerForm } from "@/components/admin/bible-trivia-composer-form";
import { SiteHeader } from "@/components/site-header";
import {
  getAdminDeleteHref,
  getAdminEditContentData,
  isAdminDeletableContentType,
  resolveInternalAppPath,
} from "@/lib/admin-content";
import { requireAdminSession } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Edit Content",
};

type EditContentPageProps = {
  params: Promise<{
    contentType: string;
    itemId: string;
  }>;
  searchParams: Promise<{
    returnTo?: string;
    error?: string;
    notice?: string;
  }>;
};

const editErrorMessages: Record<string, string> = {
  edit_invalid_target: "Edit target is invalid.",
  edit_item_not_found: "This item no longer exists.",
  edit_update_failed: "Update failed. Please try again.",
  news_missing_fields: "News title and body are required.",
  news_title_too_long: "News title cannot exceed 180 characters.",
  news_summary_too_long: "News summary cannot exceed 320 characters.",
  prayer_missing_text: "Please enter a prayer request before saving.",
  prayer_too_long: "Prayer request is too long (max 4000 characters).",
  prayer_invalid_status: "Prayer request status is invalid.",
  prayer_circle_missing_fields: "Prayer Circle title and body are required.",
  prayer_circle_title_too_long: "Prayer Circle title cannot exceed 180 characters.",
  prayer_circle_body_too_long: "Prayer Circle body is too long.",
  praise_missing_fields: "Praise title and body are required.",
  praise_title_too_long: "Praise title cannot exceed 180 characters.",
  praise_body_too_long: "Praise body is too long.",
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
  event_missing_fields: "Event title, category, and start date/time are required.",
  event_invalid_category: "Event category is invalid.",
  event_title_too_long: "Event title cannot exceed 180 characters.",
  event_description_too_long: "Event description is too long.",
  event_invalid_start: "Event start date/time is invalid.",
  event_invalid_end: "Event end date/time is invalid.",
  event_end_before_start: "Event end date/time cannot be before start date/time.",
  celebration_missing_fields: "Display name, month, and day are required.",
  celebration_invalid_type: "Celebration type is invalid.",
  celebration_name_too_long: "Display name is too long.",
  celebration_invalid_month: "Month must be between 1 and 12.",
  celebration_invalid_day: "Day must be between 1 and 31.",
  celebration_invalid_year: "Year is invalid.",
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
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const editNoticeMessages: Record<string, string> = {
  news_updated: "News item updated.",
  prayer_request_updated: "Prayer request updated.",
  prayer_circle_updated: "Prayer Circle post updated.",
  praise_updated: "Praise post updated.",
  encouragement_updated: "Encouragement post updated.",
  event_updated: "Event updated.",
  celebration_updated: "Celebration updated.",
  trivia_updated: "Bible trivia updated. Existing submissions were reset.",
};

function toLocalDateTimeInputValue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getDefaultReturnTo(contentType: string) {
  if (contentType === "news") {
    return "/";
  }

  if (contentType === "prayer-requests") {
    return "/prayer-requests";
  }

  if (contentType === "prayer-circle") {
    return "/prayer-circle";
  }

  if (contentType === "praise") {
    return "/praise";
  }

  if (contentType === "encouragement-wall") {
    return "/encouragement-wall";
  }

  if (contentType === "events") {
    return "/calendar";
  }

  if (contentType === "birthdays-anniversaries") {
    return "/birthdays-anniversaries";
  }

  return "/bible-trivia";
}

export default async function EditContentPage({ params, searchParams }: EditContentPageProps) {
  await requireAdminSession();
  const route = await params;
  const query = await searchParams;

  if (!isAdminDeletableContentType(route.contentType)) {
    notFound();
  }

  const itemId = Number.parseInt(route.itemId, 10);
  if (!Number.isFinite(itemId) || itemId <= 0) {
    notFound();
  }

  const returnTo = resolveInternalAppPath(
    query.returnTo,
    getDefaultReturnTo(route.contentType),
  );
  const currentEditPath = `/admin/edit/${route.contentType}/${itemId}?returnTo=${encodeURIComponent(returnTo)}`;
  const data = await getAdminEditContentData(route.contentType, itemId);
  const errorMessage = query.error ? editErrorMessages[query.error] : null;
  const noticeMessage = query.notice ? editNoticeMessages[query.notice] : null;

  if (!data) {
    return (
      <div className="page-wrap">
        <SiteHeader />
        <main className="content-shell narrow">
          <section className="panel">
            <h1>Item Not Found</h1>
            <p className="muted">The item was removed or no longer exists.</p>
            <div className="action-row">
              <Link className="button secondary" href={returnTo}>
                Back
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const deleteHref = getAdminDeleteHref({
    contentType: data.contentType,
    itemId: data.itemId,
    returnTo,
  });

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell narrow">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? <section className="panel auth-alert notice">{noticeMessage}</section> : null}

        <section className="hero">
          <p className="eyebrow">Admin Edit</p>
          <h1>Edit Content Item</h1>
          <p className="lead">
            Update this item, then return to the feed when you are ready.
          </p>
          <div className="action-row">
            <Link className="button secondary" href={returnTo}>
              Back To Feed
            </Link>
            <Link className="button danger" href={deleteHref}>
              Delete Item
            </Link>
          </div>
        </section>

        {data.contentType === "news" ? (
          <section className="panel">
            <h2>Edit News Item</h2>
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="news-title">
                Title
              </label>
              <input
                className="auth-input"
                id="news-title"
                name="title"
                type="text"
                maxLength={180}
                defaultValue={data.title}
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
                defaultValue={data.summary ?? ""}
              />

              <label className="auth-label" htmlFor="news-body">
                Body
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="news-body"
                name="body"
                rows={6}
                defaultValue={data.body}
                required
              />

              <label className="auth-checkbox">
                <input defaultChecked={data.isPublished} name="publishNow" type="checkbox" />
                Publish immediately
              </label>

              <button className="button primary" type="submit">
                Save News Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "prayer-requests" ? (
          <section className="panel">
            <h2>Edit Prayer Request</h2>
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="prayer-request-display-name">
                Display Name (Optional)
              </label>
              <input
                className="auth-input"
                id="prayer-request-display-name"
                name="displayName"
                type="text"
                maxLength={160}
                defaultValue={data.displayName ?? ""}
              />

              <label className="auth-checkbox">
                <input defaultChecked={data.isAnonymous} name="isAnonymous" type="checkbox" />
                Keep this request anonymous
              </label>

              <label className="auth-label" htmlFor="prayer-request-status">
                Status
              </label>
              <select
                className="auth-input"
                id="prayer-request-status"
                name="status"
                defaultValue={data.status}
              >
                <option value="open">Open</option>
                <option value="answered">Answered</option>
                <option value="archived">Archived</option>
              </select>

              <label className="auth-label" htmlFor="prayer-request-text">
                Request Text
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="prayer-request-text"
                name="requestText"
                rows={6}
                maxLength={4000}
                defaultValue={data.requestText}
                required
              />

              <button className="button primary" type="submit">
                Save Prayer Request Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "prayer-circle" ? (
          <section className="panel">
            <h2>Edit Prayer Circle Post</h2>
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="prayer-circle-title">
                Title
              </label>
              <input
                className="auth-input"
                id="prayer-circle-title"
                name="title"
                type="text"
                maxLength={180}
                defaultValue={data.title}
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
                defaultValue={data.body}
                required
              />

              <button className="button primary" type="submit">
                Save Prayer Circle Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "praise" ? (
          <section className="panel">
            <h2>Edit Praise Post</h2>
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="praise-title">
                Title
              </label>
              <input
                className="auth-input"
                id="praise-title"
                name="title"
                type="text"
                maxLength={180}
                defaultValue={data.title}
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
                defaultValue={data.body}
                required
              />

              <button className="button primary" type="submit">
                Save Praise Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "encouragement-wall" ? (
          <section className="panel">
            <h2>Edit Encouragement Post</h2>
            {data.pollVoteCount > 0 ? (
              <p className="muted">
                This post currently has {data.pollVoteCount} poll vote
                {data.pollVoteCount === 1 ? "" : "s"}. Editing poll options will reset those votes.
              </p>
            ) : null}
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="encouragement-title">
                Title
              </label>
              <input
                className="auth-input"
                id="encouragement-title"
                name="title"
                type="text"
                maxLength={180}
                defaultValue={data.title}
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
                defaultValue={data.body}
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
                defaultValue={data.pollQuestion ?? ""}
              />

              <label className="auth-label" htmlFor="encouragement-poll-options">
                Poll Options (Optional, one per line)
              </label>
              <textarea
                className="auth-input auth-textarea"
                id="encouragement-poll-options"
                name="pollOptions"
                rows={4}
                defaultValue={data.pollOptions.join("\n")}
              />

              <button className="button primary" type="submit">
                Save Encouragement Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "events" ? (
          <section className="panel">
            <h2>Edit Event</h2>
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="event-title">
                Title
              </label>
              <input
                className="auth-input"
                id="event-title"
                name="title"
                type="text"
                maxLength={180}
                defaultValue={data.title}
                required
              />

              <label className="auth-label" htmlFor="event-category">
                Category
              </label>
              <select
                className="auth-input"
                id="event-category"
                name="category"
                defaultValue={data.category}
              >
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
                defaultValue={toLocalDateTimeInputValue(data.startsAt)}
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
                defaultValue={data.endsAt ? toLocalDateTimeInputValue(data.endsAt) : ""}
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
                defaultValue={data.description ?? ""}
              />

              <label className="auth-checkbox">
                <input defaultChecked={data.isPublic} name="isPublic" type="checkbox" />
                Show this event to members
              </label>

              <button className="button primary" type="submit">
                Save Event Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "birthdays-anniversaries" ? (
          <section className="panel">
            <h2>Edit Celebration</h2>
            <form className="auth-form" action="/api/admin/content/edit" method="post">
              <input type="hidden" name="contentType" value={data.contentType} />
              <input type="hidden" name="itemId" value={data.itemId} />
              <input type="hidden" name="redirectTo" value={currentEditPath} />

              <label className="auth-label" htmlFor="celebration-name">
                Display Name
              </label>
              <input
                className="auth-input"
                id="celebration-name"
                name="displayName"
                type="text"
                maxLength={160}
                defaultValue={data.displayName}
                required
              />

              <label className="auth-label" htmlFor="celebration-type">
                Type
              </label>
              <select
                className="auth-input"
                id="celebration-type"
                name="celebrationType"
                defaultValue={data.celebrationType}
              >
                <option value="birthday">Birthday</option>
                <option value="anniversary">Anniversary</option>
              </select>

              <label className="auth-label" htmlFor="celebration-month">
                Month
              </label>
              <select
                className="auth-input"
                id="celebration-month"
                name="month"
                defaultValue={String(data.month)}
              >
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
                defaultValue={String(data.day)}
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
                defaultValue={data.year === null ? "" : String(data.year)}
              />

              <label className="auth-checkbox">
                <input defaultChecked={data.isPublic} name="isPublic" type="checkbox" />
                Show this celebration to members
              </label>

              <button className="button primary" type="submit">
                Save Celebration Changes
              </button>
            </form>
          </section>
        ) : null}

        {data.contentType === "bible-trivia" ? (
          <section className="panel">
            <h2>Edit Bible Trivia</h2>
            {data.submissionsCount > 0 ? (
              <p className="muted">
                This post has {data.submissionsCount} submission
                {data.submissionsCount === 1 ? "" : "s"}. Saving changes resets existing scores and
                answers.
              </p>
            ) : null}
            <BibleTriviaComposerForm
              actionPath="/api/admin/content/edit"
              redirectTo={currentEditPath}
              submitLabel="Save Bible Trivia Changes"
              initialTitle={data.title}
              initialSummary={data.summary ?? ""}
              initialQuestions={data.questions}
              hiddenFields={[
                { name: "contentType", value: data.contentType },
                { name: "itemId", value: data.itemId },
              ]}
            />
          </section>
        ) : null}
      </main>
    </div>
  );
}
