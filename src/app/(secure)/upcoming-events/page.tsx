import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listUpcomingEventsForMembers } from "@/lib/ministry-events";

export const metadata: Metadata = {
  title: "Upcoming Events",
};

const categoryLabels: Record<string, string> = {
  podcast: "Podcast",
  fellowship: "Fellowship",
  bbq: "BBQ Meet & Greet",
  fishing: "Fishing Trip",
  camping: "Camping Trip",
  other: "Other",
};

function formatEventWindow(startsAt: string, endsAt: string | null) {
  const start = new Date(startsAt);
  const end = endsAt ? new Date(endsAt) : null;

  if (!end) {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(start);
  }

  const startValue = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(start);

  const endValue = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(end);

  return `${startValue} - ${endValue}`;
}

export default async function UpcomingEventsPage() {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const events = await listUpcomingEventsForMembers(120);

  const podcastEvents = (events ?? []).filter((event) => event.category === "podcast");
  const fellowshipEvents = (events ?? []).filter((event) => event.category !== "podcast");

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section className="panel">
          <h1>Upcoming Events</h1>
          <p className="muted">
            Highlights for podcast releases and in-person fellowship moments across the ministry.
          </p>
        </section>

        <section className="panel">
          <h2>Podcast Highlights</h2>
          {events === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to view events.</p>
          ) : podcastEvents.length === 0 ? (
            <p className="muted">No upcoming podcast events posted yet.</p>
          ) : (
            <div className="feature-grid">
              {podcastEvents.map((event) => (
                <article className="feature-card" key={event.id}>
                  <h3>{event.title}</h3>
                  <p className="muted">{formatEventWindow(event.startsAt, event.endsAt)}</p>
                  {event.description ? (
                    <ScriptureParagraphs
                      text={event.description}
                      className="text-block muted"
                      paragraphClassName="text-block-paragraph"
                    />
                  ) : null}
                  {isAdmin ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "events",
                          itemId: event.id,
                          returnTo: "/upcoming-events",
                        })}
                      >
                        Edit Event
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "events",
                          itemId: event.id,
                          returnTo: "/upcoming-events",
                        })}
                      >
                        Delete Event
                      </Link>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <h2>In-Person Fellowship</h2>
          {events === null ? null : fellowshipEvents.length === 0 ? (
            <p className="muted">No in-person fellowship events posted yet.</p>
          ) : (
            <div className="feature-grid">
              {fellowshipEvents.map((event) => (
                <article className="feature-card" key={event.id}>
                  <h3>{event.title}</h3>
                  <p className="muted">{formatEventWindow(event.startsAt, event.endsAt)}</p>
                  <p className="muted">Category: {categoryLabels[event.category] ?? event.category}</p>
                  {event.description ? (
                    <ScriptureParagraphs
                      text={event.description}
                      className="text-block muted"
                      paragraphClassName="text-block-paragraph"
                    />
                  ) : null}
                  {isAdmin ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "events",
                          itemId: event.id,
                          returnTo: "/upcoming-events",
                        })}
                      >
                        Edit Event
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "events",
                          itemId: event.id,
                          returnTo: "/upcoming-events",
                        })}
                      >
                        Delete Event
                      </Link>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
