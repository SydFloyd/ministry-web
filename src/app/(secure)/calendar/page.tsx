import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listCalendarEventsForMembers, listUpcomingEventsForMembers } from "@/lib/ministry-events";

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

const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

type CalendarPageProps = {
  searchParams: Promise<{
    month?: string;
    year?: string;
  }>;
};

type MonthNavigation = {
  previousMonth: number;
  previousYear: number;
  nextMonth: number;
  nextYear: number;
};

type CalendarEvent = NonNullable<Awaited<ReturnType<typeof listCalendarEventsForMembers>>>[number];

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

function formatEventTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeStyle: "short",
  }).format(new Date(value));
}

function monthKey(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(value);
}

function parseMonthOrCurrent(value: string | undefined) {
  const now = new Date();
  const fallback = now.getMonth() + 1;
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(1, Math.min(12, parsed));
}

function parseYearOrCurrent(value: string | undefined) {
  const now = new Date();
  const fallback = now.getFullYear();
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(2020, Math.min(2100, parsed));
}

function getMonthNavigation(month: number, year: number): MonthNavigation {
  if (month === 1) {
    return {
      previousMonth: 12,
      previousYear: year - 1,
      nextMonth: 2,
      nextYear: year,
    };
  }

  if (month === 12) {
    return {
      previousMonth: 11,
      previousYear: year,
      nextMonth: 1,
      nextYear: year + 1,
    };
  }

  return {
    previousMonth: month - 1,
    previousYear: year,
    nextMonth: month + 1,
    nextYear: year,
  };
}

function getDaysInMonth(month: number, year: number) {
  return new Date(year, month, 0).getDate();
}

function getCalendarCells(
  month: number,
  year: number,
  eventsByDay: Map<number, CalendarEvent[]>,
) {
  const firstDayIndex = new Date(year, month - 1, 1).getDay();
  const totalDays = getDaysInMonth(month, year);

  const cells: Array<{
    key: string;
    dayNumber: number | null;
    events: CalendarEvent[];
  }> = [];

  for (let i = 0; i < firstDayIndex; i += 1) {
    cells.push({
      key: `empty-start-${i + 1}`,
      dayNumber: null,
      events: [],
    });
  }

  for (let day = 1; day <= totalDays; day += 1) {
    cells.push({
      key: `day-${day}`,
      dayNumber: day,
      events: eventsByDay.get(day) ?? [],
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      key: `empty-end-${cells.length + 1}`,
      dayNumber: null,
      events: [],
    });
  }

  return cells;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const selectedMonth = parseMonthOrCurrent(params.month);
  const selectedYear = parseYearOrCurrent(params.year);

  const [calendarEvents, upcomingEvents] = await Promise.all([
    listCalendarEventsForMembers(400),
    listUpcomingEventsForMembers(120),
  ]);

  const returnTo = `/calendar?month=${selectedMonth}&year=${selectedYear}`;
  const navigation = getMonthNavigation(selectedMonth, selectedYear);
  const selectedDate = new Date(selectedYear, selectedMonth - 1, 1);

  const eventsByDay = new Map<number, CalendarEvent[]>();
  for (const event of calendarEvents ?? []) {
    const startsAtDate = new Date(event.startsAt);
    if (
      startsAtDate.getFullYear() !== selectedYear ||
      startsAtDate.getMonth() !== selectedMonth - 1
    ) {
      continue;
    }

    const day = startsAtDate.getDate();
    const current = eventsByDay.get(day) ?? [];
    current.push(event);
    eventsByDay.set(day, current);
  }

  for (const [day, dayEvents] of eventsByDay.entries()) {
    dayEvents.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    eventsByDay.set(day, dayEvents);
  }

  const calendarCells = getCalendarCells(selectedMonth, selectedYear, eventsByDay);

  const monthEventCount = Array.from(eventsByDay.values()).reduce(
    (total, dayEvents) => total + dayEvents.length,
    0,
  );

  const podcastEvents = (upcomingEvents ?? []).filter((event) => event.category === "podcast");
  const fellowshipEvents = (upcomingEvents ?? []).filter((event) => event.category !== "podcast");

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section className="panel">
          <h1>Ministry Calendar</h1>
          <p className="muted">
            Shared ministry schedule with a monthly view and upcoming event highlights.
          </p>
        </section>

        <section className="panel">
          <h2>Monthly Calendar View</h2>
          {calendarEvents === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to view events.</p>
          ) : calendarEvents.length === 0 ? (
            <p className="muted">No calendar events published yet.</p>
          ) : (
            <>
              <div className="calendar-toolbar">
                <div className="calendar-nav">
                  <Link
                    className="button secondary"
                    href={`/calendar?month=${navigation.previousMonth}&year=${navigation.previousYear}`}
                  >
                    Previous Month
                  </Link>
                  <Link
                    className="button secondary"
                    href={`/calendar?month=${navigation.nextMonth}&year=${navigation.nextYear}`}
                  >
                    Next Month
                  </Link>
                </div>

                <form className="calendar-picker" method="get">
                  <label className="auth-label" htmlFor="calendar-month-select">
                    Month
                  </label>
                  <select
                    className="auth-input"
                    id="calendar-month-select"
                    name="month"
                    defaultValue={String(selectedMonth)}
                  >
                    {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                      <option key={month} value={month}>
                        {new Intl.DateTimeFormat("en-US", { month: "long" }).format(
                          new Date(2024, month - 1, 1),
                        )}
                      </option>
                    ))}
                  </select>

                  <label className="auth-label" htmlFor="calendar-year-select">
                    Year
                  </label>
                  <select
                    className="auth-input"
                    id="calendar-year-select"
                    name="year"
                    defaultValue={String(selectedYear)}
                  >
                    {Array.from({ length: 7 }, (_, index) => selectedYear - 3 + index).map(
                      (year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ),
                    )}
                  </select>

                  <button className="button secondary" type="submit">
                    Go
                  </button>
                </form>
              </div>

              <p className="muted">
                {monthKey(selectedDate)} - {monthEventCount} event{monthEventCount === 1 ? "" : "s"}
              </p>

              <div className="calendar-grid-wrap">
                <div className="calendar-grid">
                  {dayLabels.map((label) => (
                    <div className="calendar-grid-head" key={label}>
                      {label}
                    </div>
                  ))}

                  {calendarCells.map((cell) => (
                    <article
                      className={`calendar-day ${cell.dayNumber === null ? "is-empty" : ""}`}
                      key={cell.key}
                    >
                      {cell.dayNumber === null ? null : (
                        <>
                          <div className="calendar-day-number">{cell.dayNumber}</div>
                          {cell.events.length > 0 ? (
                            <>
                              <ul className="calendar-event-list">
                                {cell.events.slice(0, 3).map((event) => (
                                  <li className="calendar-event-item" key={event.id}>
                                    <span className="calendar-event-time">
                                      {formatEventTime(event.startsAt)}
                                    </span>
                                    <span>{event.title}</span>
                                  </li>
                                ))}
                              </ul>
                              {cell.events.length > 3 ? (
                                <p className="calendar-event-overflow">
                                  +{cell.events.length - 3} more
                                </p>
                              ) : null}
                            </>
                          ) : null}
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>

        <section className="panel">
          <h2>Upcoming Events</h2>
          {upcomingEvents === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to view events.</p>
          ) : upcomingEvents.length === 0 ? (
            <p className="muted">No upcoming events posted yet.</p>
          ) : (
            <div className="upcoming-block">
              <section>
                <h3>Podcast Highlights</h3>
                {podcastEvents.length === 0 ? (
                  <p className="muted">No upcoming podcast events posted yet.</p>
                ) : (
                  <div className="feature-grid">
                    {podcastEvents.map((event) => (
                      <article className="feature-card" key={`podcast-${event.id}`}>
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
                                returnTo,
                              })}
                            >
                              Edit Event
                            </Link>
                            <Link
                              className="button danger"
                              href={getAdminDeleteHref({
                                contentType: "events",
                                itemId: event.id,
                                returnTo,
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

              <section>
                <h3>In-Person Fellowship</h3>
                {fellowshipEvents.length === 0 ? (
                  <p className="muted">No in-person fellowship events posted yet.</p>
                ) : (
                  <div className="feature-grid">
                    {fellowshipEvents.map((event) => (
                      <article className="feature-card" key={`fellowship-${event.id}`}>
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
                                returnTo,
                              })}
                            >
                              Edit Event
                            </Link>
                            <Link
                              className="button danger"
                              href={getAdminDeleteHref({
                                contentType: "events",
                                itemId: event.id,
                                returnTo,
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
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
