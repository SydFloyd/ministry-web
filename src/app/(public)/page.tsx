import Link from "next/link";
import { FeatureGrid } from "@/components/feature-grid";
import { ScriptureParagraphs } from "@/components/scripture-paragraphs";
import { ScriptureText } from "@/components/scripture-text";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { readSessionFromCookies } from "@/lib/auth/session";
import { mvpFeatures } from "@/lib/ministry-features";
import { listPublishedNews } from "@/lib/news";

const memberComponentLinks = [
  { href: "/prayer-requests", label: "Prayer Requests" },
  { href: "/prayer-circle", label: "Prayer Circle" },
  { href: "/praise", label: "Praise" },
  { href: "/bible-trivia", label: "Bible Trivia" },
  { href: "/encouragement-wall", label: "Encouragement Wall" },
  { href: "/calendar", label: "Calendar" },
  { href: "/birthdays-anniversaries", label: "Birthdays & Anniversaries" },
  { href: "/upcoming-events", label: "Upcoming Events" },
  { href: "/contact", label: "Contact" },
];

export default async function HomePage() {
  const session = await readSessionFromCookies();
  const isApprovedMember = session?.approvalStatus === "approved";
  const isAdmin = session?.approvalStatus === "approved" && session.role === "admin";

  if (!isApprovedMember) {
    return (
      <div className="page-wrap">
        <SiteHeader />

        <main className="content-shell narrow">
          <section className="hero">
            <p className="eyebrow">Anointed Men Ministries</p>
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

  const newsItems = await listPublishedNews(8);

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section className="hero">
          <p className="eyebrow">Member Home</p>
          <h1>Welcome back, {session.fullName ?? session.email}.</h1>
          <p className="lead">
            <ScriptureText text="As iron sharpens iron, so one man sharpens another in Proverbs 27:17." />
          </p>
          <div className="action-row">
            <Link className="button primary" href="/prayer-requests">
              Open Prayer Requests
            </Link>
            {session.role === "admin" ? (
              <Link className="button secondary" href="/admin">
                Go To Admin
              </Link>
            ) : null}
          </div>
        </section>

        <section className="panel">
          <h2>Ministry Components</h2>
          <p className="muted">
            Use the header nav or jump directly to a component from here.
          </p>
          <div className="action-row">
            {memberComponentLinks.map((link) => (
              <Link key={link.href} className="button secondary" href={link.href}>
                {link.label}
              </Link>
            ))}
          </div>
        </section>

        <section className="panel">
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

        <section className="panel">
          <h2>Foundation Roadmap (MVP)</h2>
          <FeatureGrid features={mvpFeatures} />
        </section>
      </main>
    </div>
  );
}
