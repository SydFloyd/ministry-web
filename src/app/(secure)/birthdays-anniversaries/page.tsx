import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getAdminDeleteHref, getAdminEditHref } from "@/lib/admin-content";
import { requireApprovedSession } from "@/lib/auth/guards";
import { listCelebrationsForMembers, listCelebrationsForMonth } from "@/lib/celebrations";

export const metadata: Metadata = {
  title: "Birthdays and Anniversaries",
};

type BirthdaysPageProps = {
  searchParams: Promise<{
    month?: string;
  }>;
};

const MINISTRY_TIME_ZONE = "America/New_York";

function monthName(month: number) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
  }).format(new Date(Date.UTC(2024, month - 1, 1)));
}

function formatCelebrationType(value: string) {
  return value === "anniversary" ? "Anniversary" : "Birthday";
}

function formatDayMonth(month: number, day: number) {
  return `${monthName(month)} ${day}`;
}

function parseMonthOrCurrent(value: string | undefined) {
  const currentMonthValue = new Intl.DateTimeFormat("en-US", {
    month: "numeric",
    timeZone: MINISTRY_TIME_ZONE,
  }).format(new Date());
  const fallbackMonth = Number.parseInt(currentMonthValue, 10);
  const safeFallback = Number.isFinite(fallbackMonth) ? fallbackMonth : new Date().getMonth() + 1;

  if (!value) {
    return safeFallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return safeFallback;
  }

  return Math.max(1, Math.min(12, parsed));
}

export default async function BirthdaysAndAnniversariesPage({
  searchParams,
}: BirthdaysPageProps) {
  const session = await requireApprovedSession();
  const isAdmin = session.role === "admin";
  const params = await searchParams;
  const selectedMonth = parseMonthOrCurrent(params.month);

  const [upcoming, monthView] = await Promise.all([
    listCelebrationsForMembers(120),
    listCelebrationsForMonth(selectedMonth, 240),
  ]);

  const next30Days = (upcoming ?? []).filter((item) => item.daysUntil <= 30);
  const returnTo = `/birthdays-anniversaries?month=${selectedMonth}`;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section>
          <h1>Birthdays and Anniversaries</h1>
          <p className="muted">
            Celebrate the brotherhood with upcoming birthdays and anniversaries.
          </p>
        </section>

        <section className="panel">
          <h2>Next 30 Days</h2>
          {upcoming === null ? (
            <p className="muted">Database not configured yet. Set `DATABASE_URL` to view celebrations.</p>
          ) : next30Days.length === 0 ? (
            <p className="muted">No celebrations in the next 30 days.</p>
          ) : (
            <ul className="inline-list">
              {next30Days.map((item, index) => (
                <li key={`${item.source}-${item.id ?? "member"}-${index}`}>
                  <strong>{item.displayName}</strong>
                  <div className="muted">
                    {formatCelebrationType(item.celebrationType)} - {formatDayMonth(item.month, item.day)}
                  </div>
                  <div className="muted">In {item.daysUntil} day{item.daysUntil === 1 ? "" : "s"}</div>
                  {isAdmin && item.source === "admin-entry" && item.id !== null ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "birthdays-anniversaries",
                          itemId: item.id,
                          returnTo,
                        })}
                      >
                        Edit Celebration
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "birthdays-anniversaries",
                          itemId: item.id,
                          returnTo,
                        })}
                      >
                        Delete Celebration
                      </Link>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>{monthName(selectedMonth)} Board</h2>
          <p className="muted">Select a month to browse celebrations.</p>

          <form className="auth-form" method="get">
            <label className="auth-label" htmlFor="celebration-month-select">
              Month
            </label>
            <select
              className="auth-input"
              defaultValue={String(selectedMonth)}
              id="celebration-month-select"
              name="month"
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                <option key={month} value={month}>
                  {monthName(month)}
                </option>
              ))}
            </select>
            <button className="button secondary" type="submit">
              View Month
            </button>
          </form>

          {monthView === null ? null : monthView.length === 0 ? (
            <p className="muted">No celebrations recorded for {monthName(selectedMonth)}.</p>
          ) : (
            <ul className="inline-list">
              {monthView.map((item, index) => (
                <li key={`${item.source}-${item.id ?? "member"}-${index}`}>
                  <strong>{item.displayName}</strong>
                  <div className="muted">{formatCelebrationType(item.celebrationType)}</div>
                  <div className="muted">{formatDayMonth(item.month, item.day)}</div>
                  {item.source === "member-profile" ? (
                    <div className="muted">Source: Member profile birthday</div>
                  ) : null}
                  {isAdmin && item.source === "admin-entry" && item.id !== null ? (
                    <div className="action-row">
                      <Link
                        className="button secondary"
                        href={getAdminEditHref({
                          contentType: "birthdays-anniversaries",
                          itemId: item.id,
                          returnTo,
                        })}
                      >
                        Edit Celebration
                      </Link>
                      <Link
                        className="button danger"
                        href={getAdminDeleteHref({
                          contentType: "birthdays-anniversaries",
                          itemId: item.id,
                          returnTo,
                        })}
                      >
                        Delete Celebration
                      </Link>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
