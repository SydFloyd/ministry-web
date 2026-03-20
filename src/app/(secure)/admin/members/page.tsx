import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { requireAdminSession } from "@/lib/auth/guards";
import {
  listMembersForAdmin,
  listPendingMembers,
} from "@/lib/auth/member-auth";

export const metadata: Metadata = {
  title: "Member Management",
};

type AdminMembersPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
  }>;
};

const memberManagementErrorMessages: Record<string, string> = {
  invalid_approval_status: "Requested approval status was invalid.",
  member_access_invalid_action: "Requested member access action was invalid.",
  member_access_self_suspend_disallowed: "You cannot suspend your own account.",
  member_access_update_failed: "Could not update member access. Please retry.",
  member_role_invalid_role: "Requested member role was invalid.",
  member_role_self_demote_disallowed: "You cannot demote your own admin role.",
  member_role_update_failed: "Could not update member role. Please retry.",
  protected_admin_demotion_disallowed:
    "This protected admin account cannot be demoted from admin role.",
  database_unavailable: "Database is unavailable. Check DATABASE_URL.",
  approval_update_failed: "Could not update approval status. Please retry.",
  database_not_initialized: "Database schema is not initialized yet.",
  database_permission_denied: "Database permissions are missing for this action.",
};

const memberManagementNoticeMessages: Record<string, string> = {
  approval_updated: "Member approval status updated.",
  approval_no_change: "Member approval status was already set to that value.",
  member_not_found: "That member record no longer exists.",
  member_suspended: "Member access suspended.",
  member_already_suspended: "Member is already suspended.",
  member_reactivated: "Member access reactivated.",
  member_already_reactivated: "Member is already active.",
  member_promoted: "Member promoted to admin.",
  member_demoted: "Admin demoted to member.",
  member_role_no_change: "Member role was already set to that value.",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatMemberRoleLabel(role: string) {
  return role === "admin" ? "Admin" : "Member";
}

function formatMemberAccessLabel(approvalStatus: string) {
  if (approvalStatus === "approved") {
    return "Active";
  }

  if (approvalStatus === "rejected") {
    return "Suspended";
  }

  return "Pending";
}

export default async function AdminMembersPage({ searchParams }: AdminMembersPageProps) {
  const session = await requireAdminSession();
  const params = await searchParams;
  const [pendingMembers, allMembers] = await Promise.all([
    listPendingMembers(100),
    listMembersForAdmin(300),
  ]);
  const errorMessage = params.error ? memberManagementErrorMessages[params.error] : null;
  const noticeMessage = params.notice ? memberManagementNoticeMessages[params.notice] : null;
  const returnTo = "/admin/members";

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? <section className="panel auth-alert notice">{noticeMessage}</section> : null}

        <section>
          <h1>Member Management</h1>
          <p className="muted">
            Manage approvals, admin privileges, and member access from one place.
          </p>
          <div className="action-row">
            <Link className="button secondary" href="/admin">
              Back To Admin Dashboard
            </Link>
            <Link className="button secondary" href="/admin/audit">
              Open Audit And Safety
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>Pending Membership Approvals</h2>
          {pendingMembers === null ? (
            <p className="muted">
              Database is not configured. Set `DATABASE_URL` to manage approvals.
            </p>
          ) : pendingMembers.length === 0 ? (
            <p className="muted">No pending signup requests.</p>
          ) : (
            <ul className="inline-list">
              {pendingMembers.map((member) => (
                <li key={member.id}>
                  <strong>{member.fullName ?? "Unnamed Member"}</strong> ({member.email})
                  <div className="muted">Requested: {formatDate(member.createdAt)}</div>
                  <div className="action-row">
                    <form action={`/api/admin/members/${member.id}/approval`} method="post">
                      <input type="hidden" name="status" value="approved" />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <button className="button primary" type="submit">
                        Approve
                      </button>
                    </form>
                    <form action={`/api/admin/members/${member.id}/approval`} method="post">
                      <input type="hidden" name="status" value="rejected" />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <button className="button secondary" type="submit">
                        Reject
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>All Members</h2>
          <p className="muted">
            Promote trusted leaders, demote admins, and suspend or reactivate member access.
          </p>
          {allMembers === null ? (
            <p className="muted">
              Database is not configured. Set `DATABASE_URL` to manage member roles and access.
            </p>
          ) : allMembers.length === 0 ? (
            <p className="muted">No member records found.</p>
          ) : (
            <ul className="inline-list">
              {allMembers.map((member) => {
                const isSelf = member.id === session.memberId;
                const displayName = member.fullName ?? "Unnamed Member";

                return (
                  <li key={member.id}>
                    <strong>
                      {displayName} ({member.email})
                    </strong>
                    <div className="muted">
                      Role: {formatMemberRoleLabel(member.role)} | Access:{" "}
                      {formatMemberAccessLabel(member.approvalStatus)}
                    </div>
                    <div className="muted">Joined: {formatDate(member.createdAt)}</div>
                    {member.approvedAt ? (
                      <div className="muted">Last approved: {formatDate(member.approvedAt)}</div>
                    ) : null}

                    <div className="action-row">
                      {member.role === "member" ? (
                        <form action={`/api/admin/members/${member.id}/role`} method="post">
                          <input type="hidden" name="role" value="admin" />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button
                            className="button secondary"
                            disabled={member.approvalStatus !== "approved"}
                            type="submit"
                          >
                            Promote To Admin
                          </button>
                        </form>
                      ) : (
                        <form action={`/api/admin/members/${member.id}/role`} method="post">
                          <input type="hidden" name="role" value="member" />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button className="button secondary" disabled={isSelf} type="submit">
                            Demote To Member
                          </button>
                        </form>
                      )}

                      {member.approvalStatus === "approved" ? (
                        <form action={`/api/admin/members/${member.id}/access`} method="post">
                          <input type="hidden" name="action" value="suspend" />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button className="button danger" disabled={isSelf} type="submit">
                            Suspend Access
                          </button>
                        </form>
                      ) : member.approvalStatus === "rejected" ? (
                        <form action={`/api/admin/members/${member.id}/access`} method="post">
                          <input type="hidden" name="action" value="reactivate" />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button className="button primary" type="submit">
                            Reactivate Access
                          </button>
                        </form>
                      ) : (
                        <form action={`/api/admin/members/${member.id}/access`} method="post">
                          <input type="hidden" name="action" value="reactivate" />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button className="button primary" type="submit">
                            Approve Access
                          </button>
                        </form>
                      )}
                    </div>

                    {isSelf ? (
                      <div className="muted">Your own admin role and access cannot be reduced here.</div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

      </main>
    </div>
  );
}
