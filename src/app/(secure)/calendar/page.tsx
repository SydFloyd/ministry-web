import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listCalendarEventsForMembers } from "@/lib/ministry-events";

export const metadata: Metadata = {
  title: "Calendar",
};

const categoryLabels: Record<string, string> = {
  podcast: "Podcast",
  fellowship: "Fellowship",
  bbq: "BBQ",
  fishing: "Fishing",
  camping: "Camping",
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

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (sameDay) {
    const date = new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
    }).format(start);

    const startTime = new Intl.DateTimeFormat("en-US", {
      timeStyle: "short",
    }).format(start);

    const endTime = new Intl.DateTimeFormat("en-US", {
      timeStyle: "short",
    }).format(end);

    return `${date} ${startTime} - ${endTime}`;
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

function monthKey(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default async function CalendarPage() {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const events = await listCalendarEventsForMembers(300);

  const eventsByMonth = new Map<string, NonNullable<typeof events>>();
  for (const event of events ?? []) {
    const key = monthKey(event.startsAt);
    const current = eventsByMonth.get(key) ?? [];
    current.push(event);
    eventsByMonth.set(key, current);
  }

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section className="panel">
          <h1>Ministry Calendar</h1>
          <p className="muted">
            Shared ministry schedule for podcasts, gatherings, and in-person fellowship.
          </p>
        </section>

        <section className="panel">
          <h2>Calendar Feed</h2>
          {events === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to view events.</p>
          ) : events.length === 0 ? (
            <p className="muted">No calendar events published yet.</p>
          ) : (
            <ul className="inline-list">
              {Array.from(eventsByMonth.entries()).map(([month, monthEvents]) => (
                <li key={month}>
                  <h3>{month}</h3>
                  <ul className="inline-list">
                    {monthEvents.map((event) => (
                      <li key={event.id}>
                        <strong>{event.title}</strong>
                        <div className="muted">{formatEventWindow(event.startsAt, event.endsAt)}</div>
                        <div className="muted">Category: {categoryLabels[event.category] ?? event.category}</div>
                        {event.description ? (
                          <ScriptureParagraphs
                            text={event.description}
                            className="text-block"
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
                                returnTo: "/calendar",
                              })}
                            >
                              Edit Event
                            </Link>
                            <Link
                              className="button danger"
                              href={getAdminDeleteHref({
                                contentType: "events",
                                itemId: event.id,
                                returnTo: "/calendar",
                              })}
                            >
                              Delete Event
                            </Link>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
