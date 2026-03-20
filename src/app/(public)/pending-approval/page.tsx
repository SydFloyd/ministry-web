import type { Metadata } from "next";
import Link from "next/link";
import { ScriptureText } from "@/components/scripture-text";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Pending Approval",
};

type PendingApprovalPageProps = {
  searchParams: Promise<{ notice?: string }>;
};

const pendingNotices: Record<string, string> = {
  signup_submitted: "Your request was submitted successfully.",
};

export default async function PendingApprovalPage({ searchParams }: PendingApprovalPageProps) {
  const params = await searchParams;
  const noticeMessage = params.notice ? pendingNotices[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell narrow">
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="panel">
          <h1>Your membership request is pending review.</h1>
          <p className="muted">
            A ministry leader will approve your request before private pages become available.
          </p>

          <p className="muted">
            <ScriptureText text="Be strong and courageous in Joshua 1:9 while you wait." />
          </p>

          <div className="action-row">
            <Link className="button primary" href="/sign-in">
              Back To Sign In
            </Link>
            <Link className="button secondary" href="/">
              Return Home
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
