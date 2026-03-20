import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import {
  getAdminDeletePreview,
  isAdminDeletableContentType,
  resolveInternalAppPath,
} from "@/lib/admin-content";
import { requireAdminSession } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Delete Content",
};

type DeleteContentPageProps = {
  params: Promise<{
    contentType: string;
    itemId: string;
  }>;
  searchParams: Promise<{
    returnTo?: string;
    error?: string;
  }>;
};

const deleteErrorMessages: Record<string, string> = {
  delete_invalid_target: "Delete target is invalid.",
  delete_missing_confirmation: "Please check the confirmation box before deleting.",
  delete_not_found: "This item no longer exists.",
  delete_failed: "Failed to delete the item. Please try again.",
  database_unavailable: "Database is unavailable right now.",
  database_not_initialized: "Database schema has not been initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

export default async function DeleteContentPage({
  params,
  searchParams,
}: DeleteContentPageProps) {
  await requireAdminSession();
  const route = await params;
  const query = await searchParams;

  if (!isAdminDeletableContentType(route.contentType)) {
    notFound();
  }

  const itemId = Number.parseInt(route.itemId, 10);
  if (!Number.isFinite(itemId) || itemId <= 0) {
    notFound();
  }

  const returnTo = resolveInternalAppPath(query.returnTo, "/admin");
  const confirmTo = `/admin/delete/${route.contentType}/${itemId}?returnTo=${encodeURIComponent(returnTo)}`;
  const preview = await getAdminDeletePreview(route.contentType, itemId);
  const errorMessage = query.error ? deleteErrorMessages[query.error] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell narrow">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}

        <section className="hero">
          <p className="eyebrow">Admin Delete</p>
          <h1>Delete Content Item</h1>
          <p className="lead">
            This action permanently removes content and cannot be undone.
          </p>
        </section>

        {!preview ? (
          <section className="panel">
            <h2>Item Not Found</h2>
            <p className="muted">
              The requested item was already removed or does not exist.
            </p>
            <div className="action-row">
              <Link className="button secondary" href={returnTo}>
                Back
              </Link>
            </div>
          </section>
        ) : (
          <section className="panel">
            <h2>Delete Verification</h2>

            <ul className="inline-list">
              <li>
                <strong>{preview.label}</strong>
                <div className="muted">ID: {preview.itemId}</div>
                <div className="muted">Title: {preview.title}</div>
                {preview.summary ? <div className="muted">{preview.summary}</div> : null}
              </li>
            </ul>

            <form className="auth-form" action="/api/admin/content/delete" method="post">
              <input type="hidden" name="contentType" value={route.contentType} />
              <input type="hidden" name="itemId" value={itemId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="confirmTo" value={confirmTo} />

              <label className="auth-checkbox">
                <input name="confirmIntent" type="checkbox" required />
                I understand this permanently deletes this item.
              </label>

              <div className="action-row">
                <button className="button danger" type="submit">
                  Delete Permanently
                </button>
                <Link className="button secondary" href={returnTo}>
                  Cancel
                </Link>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
