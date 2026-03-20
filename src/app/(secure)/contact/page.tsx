import type { Metadata } from "next";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listContactMessagesForMember } from "@/lib/contact-messages";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Contact",
};

type ContactPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const contactErrorMessages: Record<string, string> = {
  contact_invalid_category: "Please choose a valid contact category.",
  contact_missing_fields: "Please complete subject and message.",
  contact_subject_too_long: "Subject is too long (max 180 characters).",
  contact_message_too_long: "Message is too long (max 4000 characters).",
  contact_submit_failed: "Could not send your message. Please try again.",
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const contactNoticeMessages: Record<string, string> = {
  contact_submitted: "Message sent to ministry leadership.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatStatus(value: string) {
  return value === "resolved" ? "Resolved" : "Open";
}

export default async function ContactPage({ searchParams }: ContactPageProps) {
  const session = await requireApprovedSession();
  const params = await searchParams;
  const [messages, siteSettings] = await Promise.all([
    listContactMessagesForMember(session.memberId, 40),
    getSiteSettings(),
  ]);
  const errorMessage = params.error ? contactErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? contactNoticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Contact Emails</h1>
          <p className="muted">
            General ministry info:{" "}
            <a href={`mailto:${siteSettings.contactInfoEmail}`}>{siteSettings.contactInfoEmail}</a>
          </p>
          <p className="muted">
            Report platform bugs:{" "}
            <a href={`mailto:${siteSettings.contactDevelopersEmail}`}>
              {siteSettings.contactDevelopersEmail}
            </a>
          </p>
        </section>

        <section className="panel">
          <h2>Contact Leadership</h2>
          <p className="muted">
            Send a private message to ministry leadership for support, follow-up, or event questions.
          </p>

          <form className="auth-form" action="/api/contact/create" method="post">
            <label className="auth-label" htmlFor="contact-category">
              Category
            </label>
            <select className="auth-input" id="contact-category" name="category" defaultValue="general">
              <option value="general">General</option>
              <option value="prayer">Prayer</option>
              <option value="support">Support</option>
              <option value="event">Event</option>
              <option value="other">Other</option>
            </select>

            <label className="auth-label" htmlFor="contact-subject">
              Subject
            </label>
            <input
              className="auth-input"
              id="contact-subject"
              name="subject"
              maxLength={180}
              required
              type="text"
            />

            <label className="auth-label" htmlFor="contact-message">
              Message
            </label>
            <textarea
              className="auth-input auth-textarea"
              id="contact-message"
              name="messageText"
              rows={5}
              maxLength={4000}
              required
            />

            <button className="button primary" type="submit">
              Send Message
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Your Recent Messages</h2>
          {messages === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to use contact.</p>
          ) : messages.length === 0 ? (
            <p className="muted">No messages sent yet.</p>
          ) : (
            <ul className="inline-list">
              {messages.map((message) => (
                <li key={message.id}>
                  <strong>{message.subject}</strong>
                  <div className="muted">Category: {message.category}</div>
                  <div className="muted">Status: {formatStatus(message.status)}</div>
                  <div className="muted">Sent: {formatDate(message.createdAt)}</div>
                  {message.resolvedAt ? (
                    <div className="muted">Resolved: {formatDate(message.resolvedAt)}</div>
                  ) : null}
                  <ScriptureParagraphs
                    text={message.messageText}
                    className="text-block"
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

