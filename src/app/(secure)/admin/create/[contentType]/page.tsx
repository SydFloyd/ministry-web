import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    statusLabel: "Scaffold only",
    buildNotes: [
      "Admin-authored prayer focus title and body.",
      "Optional active window (start/end dates).",
      "Member prayer acknowledgements and engagement tracking.",
    ],
  },
  praise: {
    title: "Create Praise Post",
    summary: "Share answered-prayer testimonies and praise reports.",
    statusLabel: "Scaffold only",
    buildNotes: [
      "Admin-authored testimony title and story body.",
      "Optional category and tag support.",
      "Pinned highlights for recent answered prayers.",
    ],
  },
  "bible-trivia": {
    title: "Create Bible Trivia",
    summary: "Scaffold the weekly five-question Bible trivia workflow.",
    statusLabel: "Scaffold only",
    buildNotes: [
      "Weekly schedule with one published trivia set.",
      "Five question prompts with multiple-choice answers.",
      "Submission and correct-answer analytics.",
    ],
  },
  "encouragement-wall": {
    title: "Create Encouragement Wall Post",
    summary: "Prepare encouragement posts and optional poll prompts.",
    statusLabel: "Scaffold only",
    buildNotes: [
      "Admin-authored encouragement posts.",
      "Optional single-question poll per post.",
      "Member comments with moderation workflow.",
    ],
  },
  "birthdays-anniversaries": {
    title: "Create Birthday and Anniversary Post",
    summary: "Publish celebration highlights for birthdays and anniversaries.",
    statusLabel: "Scaffold only",
    buildNotes: [
      "Create a celebration note with date grouping.",
      "Include optional scripture or encouragement text.",
      "Visibility controls for privacy-sensitive entries.",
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

const newsErrorMessages: Record<string, string> = {
  news_missing_fields: "News title and body are required.",
  news_title_too_long: "News title cannot exceed 180 characters.",
  news_summary_too_long: "News summary cannot exceed 320 characters.",
  news_create_failed: "Failed to publish news item.",
  database_unavailable: "Database is unavailable. Check DATABASE_URL.",
};

const newsNoticeMessages: Record<string, string> = {
  news_created: "News item saved successfully.",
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
  const errorMessage =
    contentType === "news" && query.error ? newsErrorMessages[query.error] : null;
  const noticeMessage =
    contentType === "news" && query.notice ? newsNoticeMessages[query.notice] : null;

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
        ) : (
          <section className="panel">
            <h2>Composer Scaffold</h2>
            <p className="muted">
              This composer is intentionally scaffolded and ready for implementation.
            </p>
            <p className="muted">
              For now, please continue using existing live features while this workflow is built.
            </p>
          </section>
        )}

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
