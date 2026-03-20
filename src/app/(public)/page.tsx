import Link from "next/link";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { ScriptureText } from "@/components/scripture-text";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { readSessionFromCookies } from "@/lib/auth/session";
import { listRecentTriviaPosts } from "@/lib/bible-trivia";
import { listUpcomingEventsForMembers } from "@/lib/ministry-events";
import { listPublishedNews } from "@/lib/news";
import { listPublishedPrayerCirclePosts } from "@/lib/prayer-circle";
import { getSiteSettings } from "@/lib/site-settings";

const HOME_UPCOMING_EVENTS_LIMIT = 5;
const HOME_PRAYER_FEED_LIMIT = 5;

const eventCategoryLabels: Record<string, string> = {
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function HomePage() {
  const [session, siteSettings] = await Promise.all([readSessionFromCookies(), getSiteSettings()]);
  const isApprovedMember = session?.approvalStatus === "approved";
  const isAdmin = session?.approvalStatus === "approved" && session.role === "admin";

  if (!isApprovedMember) {
    return (
      <div className="page-wrap">
        <SiteHeader />

        <main className="content-shell narrow">
          <section className="hero hero-public-home">
            <p className="eyebrow">{siteSettings.siteName}</p>
            <h1>A private ministry space for prayer, Scripture, and fellowship.</h1>
            <p className="lead">
              <ScriptureText text="Behold, how good and pleasant it is when brothers dwell in unity in Psalm 133:1." />
            </p>
            <div className="action-row">
              <Link className="button primary" href="/sign-in">
                Sign In
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const [newsItems, latestTriviaPosts, upcomingEvents, prayerFeedItems] = await Promise.all([
    listPublishedNews(8),
    listRecentTriviaPosts(1),
    listUpcomingEventsForMembers(HOME_UPCOMING_EVENTS_LIMIT),
    listPublishedPrayerCirclePosts(session.memberId, HOME_PRAYER_FEED_LIMIT),
  ]);

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell dashboard-shell">
        <section className="hero hero-member-home">
          <p className="eyebrow">Member Home</p>
          <h1>Welcome back, {session.fullName ?? session.email}.</h1>
          <p className="lead">
            <ScriptureText text="As iron sharpens iron, so one man sharpens another in Proverbs 27:17." />
          </p>
          <div className="action-row hero-shortcuts">
            <Link className="button secondary" href="/prayer-circle">
              Prayer Circle
            </Link>
            <Link className="button secondary" href="/calendar">
              Calendar
            </Link>
            <Link className="button secondary" href="/contact">
              Contact
            </Link>
          </div>
        </section>

        <section className="panel panel-primary">
          <p className="panel-kicker">Community Updates</p>
          <h2>News Feed</h2>
          {newsItems === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to show news.</p>
          ) : newsItems.length === 0 ? (
            <p className="muted">No news has been published yet.</p>
          ) : (
            <ul className="inline-list">
              {newsItems.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}</strong>
                  {item.summary ? (
                    <ScriptureParagraphs
                      text={item.summary}
                      className="text-block"
                      paragraphClassName="text-block-paragraph"
                    />
                  ) : null}
                  <ScriptureParagraphs
                    text={item.body}
                    className="text-block muted"
                    paragraphClassName="text-block-paragraph"
                  />
                  {isAdmin ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "news",
                          itemId: item.id,
                          returnTo: "/",
                        })}
                      >
                        Edit News Item
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "news",
                          itemId: item.id,
                          returnTo: "/",
                        })}
                      >
                        Delete News Item
                      </Link>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="home-secondary-grid">
          <section className="panel panel-secondary">
            <p className="panel-kicker">Engagement</p>
            <h2>Latest Bible Trivia</h2>
            {latestTriviaPosts === null ? (
              <p className="muted">
                Database not configured yet. Set `DATABASE_URL` to show Bible trivia.
              </p>
            ) : latestTriviaPosts.length === 0 ? (
              <p className="muted">No Bible trivia post has been published yet.</p>
            ) : (
              <>
                <ul className="inline-list">
                  {latestTriviaPosts.map((post) => (
                    <li key={post.id}>
                      <strong>{post.title}</strong>
                      {post.summary ? (
                        <ScriptureParagraphs
                          text={post.summary}
                          className="text-block muted"
                          paragraphClassName="text-block-paragraph"
                        />
                      ) : null}
                      <div className="muted">Published {formatDate(post.publishedAt)}</div>
                    </li>
                  ))}
                </ul>
                <div className="action-row">
                  <Link className="button secondary" href="/bible-trivia">
                    Open Bible Trivia
                  </Link>
                </div>
              </>
            )}
          </section>

          <section className="panel panel-secondary">
            <p className="panel-kicker">Schedule</p>
            <h2>Top Upcoming Events</h2>
            {upcomingEvents === null ? (
              <p className="muted">
                Database not configured yet. Set `DATABASE_URL` to show events.
              </p>
            ) : upcomingEvents.length === 0 ? (
              <p className="muted">No upcoming events have been posted yet.</p>
            ) : (
              <>
                <ul className="inline-list">
                  {upcomingEvents.map((event) => (
                    <li key={event.id}>
                      <strong>{event.title}</strong>
                      <div className="muted">{formatEventWindow(event.startsAt, event.endsAt)}</div>
                      <div className="muted">
                        Category: {eventCategoryLabels[event.category] ?? event.category}
                      </div>
                      {event.description ? (
                        <ScriptureParagraphs
                          text={event.description}
                          className="text-block muted"
                          paragraphClassName="text-block-paragraph"
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
                <div className="action-row">
                  <Link className="button secondary" href="/calendar">
                    Open Full Calendar
                  </Link>
                </div>
              </>
            )}
          </section>

          <section className="panel panel-secondary home-secondary-span">
            <p className="panel-kicker">Intercession</p>
            <h2>Top Prayer Request Feed</h2>
            {prayerFeedItems === null ? (
              <p className="muted">
                Database not configured yet. Set `DATABASE_URL` to show prayer feed posts.
              </p>
            ) : prayerFeedItems.length === 0 ? (
              <p className="muted">No prayer feed posts have been published yet.</p>
            ) : (
              <>
                <ul className="inline-list">
                  {prayerFeedItems.map((post) => (
                    <li key={post.id}>
                      <strong>{post.title}</strong>
                      <ScriptureParagraphs
                        text={post.body}
                        className="text-block muted"
                        paragraphClassName="text-block-paragraph"
                      />
                      <div className="muted">
                        Posted by {post.authorName} on {formatDate(post.publishedAt)}
                      </div>
                      <div className="muted">
                        {post.reactionCount} brother{post.reactionCount === 1 ? "" : "s"} marked in
                        prayer.
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="action-row">
                  <Link className="button secondary" href="/prayer-circle">
                    Open Prayer Circle
                  </Link>
                </div>
              </>
            )}
          </section>
        </section>
      </main>
    </div>
  );
}
