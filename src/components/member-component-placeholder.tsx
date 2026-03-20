import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { requireApprovedSession } from "@/lib/auth/guards";

type MemberComponentPlaceholderProps = {
  title: string;
  summary: string;
  buildNotes: string[];
};

export async function MemberComponentPlaceholder({
  title,
  summary,
  buildNotes,
}: MemberComponentPlaceholderProps) {
  const session = await requireApprovedSession();

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section className="hero">
          <p className="eyebrow">Members Only</p>
          <h1>{title}</h1>
          <p className="lead">{summary}</p>
          <p className="muted">Signed in as {session.fullName ?? session.email}.</p>
          <div className="action-row">
            <Link className="button primary" href="/">
              Back to Member Home
            </Link>
            {session.role === "admin" ? (
              <Link className="button secondary" href="/admin">
                Open Admin
              </Link>
            ) : null}
          </div>
        </section>

        <section className="panel">
          <h2>Planned Build</h2>
          <p className="muted">This route is scaffolded and ready for implementation.</p>
          <ul className="inline-list">
            {buildNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
