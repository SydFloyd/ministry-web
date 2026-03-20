import { getSqlClient } from "@/lib/db/client";
import { isApprovalStatus, isMemberRole } from "@/lib/auth/constants";

type MemberAuthRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  approval_status: string;
  password_hash: string;
};

type CreatedMemberRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  approval_status: string;
};

export type AuthMember = {
  id: string;
  email: string;
  fullName: string | null;
  role: "member" | "admin";
  approvalStatus: "pending" | "approved" | "rejected";
  passwordHash: string;
};

export type CreatedMember = {
  id: string;
  email: string;
  fullName: string | null;
  role: "member" | "admin";
  approvalStatus: "pending" | "approved" | "rejected";
};

export type PendingMember = {
  id: string;
  email: string;
  fullName: string | null;
  createdAt: string;
};

export type AdminManagedMember = {
  id: string;
  email: string;
  fullName: string | null;
  role: "member" | "admin";
  approvalStatus: "pending" | "approved" | "rejected";
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
};

export type MemberAdminAction = {
  id: number;
  memberId: string;
  actionType: "approval_status" | "role";
  previousValue: string | null;
  newValue: string | null;
  createdAt: string;
  targetEmail: string | null;
  targetFullName: string | null;
  actorEmail: string | null;
  actorFullName: string | null;
};

export type MemberNameChangeHistory = {
  id: number;
  memberId: string;
  previousFullName: string | null;
  newFullName: string | null;
  changeSource: "self_service" | "admin_update" | "system";
  changedAt: string;
  targetEmail: string | null;
  targetFullName: string | null;
  actorEmail: string | null;
  actorFullName: string | null;
};

export type SetMemberApprovalStatusResult = "updated" | "member_not_found" | "no_change";
export type SetMemberRoleResult = "updated" | "member_not_found" | "no_change";

type SignupInput = {
  email: string;
  fullName: string | null;
  birthDate: string | null;
  passwordHash: string;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function mapAuthRow(row: MemberAuthRow): AuthMember | null {
  if (!isMemberRole(row.role) || !isApprovalStatus(row.approval_status)) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    approvalStatus: row.approval_status,
    passwordHash: row.password_hash,
  };
}

function mapCreatedMemberRow(row: CreatedMemberRow): CreatedMember | null {
  if (!isMemberRole(row.role) || !isApprovalStatus(row.approval_status)) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    approvalStatus: row.approval_status,
  };
}

export async function findMemberForAuth(emailInput: string) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const normalizedEmail = normalizeEmail(emailInput);

  const rows = await sql<MemberAuthRow[]>`
    select
      members.id,
      members.email,
      members.full_name,
      members.role,
      members.approval_status,
      member_credentials.password_hash
    from members
    inner join member_credentials on member_credentials.member_id = members.id
    where lower(members.email) = ${normalizedEmail}
    limit 1
  `;

  const row = rows[0];
  if (!row) {
    return null;
  }

  return mapAuthRow(row);
}

export async function createMemberWithPassword(input: SignupInput) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const normalizedEmail = normalizeEmail(input.email);
  const fullName = input.fullName?.trim() || null;
  const birthDate = input.birthDate?.trim() || null;

  const initialAdminEmail = normalizeEmail(process.env.INITIAL_ADMIN_EMAIL ?? "");
  const isBootstrapAdmin = initialAdminEmail.length > 0 && normalizedEmail === initialAdminEmail;

  const role = isBootstrapAdmin ? "admin" : "member";
  const approvalStatus = isBootstrapAdmin ? "approved" : "pending";
  const approvedAt = isBootstrapAdmin ? new Date() : null;

  try {
    const insertedMembers = await sql<CreatedMemberRow[]>`
      insert into members (
        email,
        full_name,
        birth_date,
        role,
        approval_status,
        approved_at
      )
      values (
        ${normalizedEmail},
        ${fullName},
        ${birthDate},
        ${role},
        ${approvalStatus},
        ${approvedAt}
      )
      returning id, email, full_name, role, approval_status
    `;

    const created = insertedMembers[0];

    try {
      await sql`
        insert into member_credentials (
          member_id,
          password_hash
        )
        values (
          ${created.id},
          ${input.passwordHash}
        )
      `;
    } catch {
      await sql`
        delete from members
        where id = ${created.id}
      `;
      throw new Error("CREDENTIAL_CREATE_FAILED");
    }

    const mapped = mapCreatedMemberRow(created);
    if (!mapped) {
      throw new Error("MEMBER_ROLE_OR_APPROVAL_INVALID");
    }

    return mapped;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new Error("EMAIL_ALREADY_EXISTS");
    }

    throw error;
  }
}

type PendingMemberRow = {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
};

type AdminManagedMemberRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  approval_status: string;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
};

type MemberAdminActionRow = {
  id: number | string;
  member_id: string;
  action_type: string;
  previous_value: string | null;
  new_value: string | null;
  created_at: string;
  target_email: string | null;
  target_full_name: string | null;
  actor_email: string | null;
  actor_full_name: string | null;
};

type MemberNameChangeRow = {
  id: number | string;
  member_id: string;
  previous_full_name: string | null;
  new_full_name: string | null;
  change_source: string;
  changed_at: string;
  target_email: string | null;
  target_full_name: string | null;
  actor_email: string | null;
  actor_full_name: string | null;
};

type MemberProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  approval_status: string;
};

export type MemberProfile = {
  id: string;
  email: string;
  fullName: string | null;
  role: "member" | "admin";
  approvalStatus: "pending" | "approved" | "rejected";
};

function mapMemberProfileRow(row: MemberProfileRow): MemberProfile | null {
  if (!isMemberRole(row.role) || !isApprovalStatus(row.approval_status)) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    approvalStatus: row.approval_status,
  };
}

export async function listPendingMembers(limit = 100) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<PendingMemberRow[]>`
    select id, email, full_name, created_at
    from members
    where approval_status = 'pending'
    order by created_at asc
    limit ${Math.max(1, Math.min(limit, 200))}
  `;

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    createdAt: row.created_at,
  }));
}

export async function getMemberProfileById(memberId: string) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<MemberProfileRow[]>`
    select id, email, full_name, role, approval_status
    from members
    where id = ${memberId}
    limit 1
  `;

  const row = rows[0];
  if (!row) {
    return null;
  }

  return mapMemberProfileRow(row);
}

export async function listMembersForAdmin(limit = 300) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<AdminManagedMemberRow[]>`
    select
      id,
      email,
      full_name,
      role,
      approval_status,
      created_at,
      updated_at,
      approved_at
    from members
    order by created_at desc
    limit ${Math.max(1, Math.min(limit, 500))}
  `;

  return rows
    .map((row) => {
      if (!isMemberRole(row.role) || !isApprovalStatus(row.approval_status)) {
        return null;
      }

      return {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        approvalStatus: row.approval_status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        approvedAt: row.approved_at,
      } satisfies AdminManagedMember;
    })
    .filter((row): row is AdminManagedMember => row !== null);
}

export async function listRecentMemberAdminActions(limit = 120) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<MemberAdminActionRow[]>`
    select
      member_admin_actions.id,
      member_admin_actions.member_id,
      member_admin_actions.action_type,
      member_admin_actions.previous_value,
      member_admin_actions.new_value,
      member_admin_actions.created_at,
      target_member.email as target_email,
      target_member.full_name as target_full_name,
      actor_member.email as actor_email,
      actor_member.full_name as actor_full_name
    from member_admin_actions
    left join members as target_member on target_member.id = member_admin_actions.member_id
    left join members as actor_member on actor_member.id = member_admin_actions.changed_by
    order by member_admin_actions.created_at desc
    limit ${Math.max(1, Math.min(limit, 300))}
  `;

  return rows
    .map((row) => {
      if (row.action_type !== "approval_status" && row.action_type !== "role") {
        return null;
      }

      return {
        id: Number.parseInt(String(row.id), 10),
        memberId: row.member_id,
        actionType: row.action_type,
        previousValue: row.previous_value,
        newValue: row.new_value,
        createdAt: row.created_at,
        targetEmail: row.target_email,
        targetFullName: row.target_full_name,
        actorEmail: row.actor_email,
        actorFullName: row.actor_full_name,
      } satisfies MemberAdminAction;
    })
    .filter((row): row is MemberAdminAction => row !== null && Number.isFinite(row.id));
}

export async function listRecentMemberNameChanges(limit = 120) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<MemberNameChangeRow[]>`
    select
      member_name_changes.id,
      member_name_changes.member_id,
      member_name_changes.previous_full_name,
      member_name_changes.new_full_name,
      member_name_changes.change_source,
      member_name_changes.changed_at,
      target_member.email as target_email,
      target_member.full_name as target_full_name,
      actor_member.email as actor_email,
      actor_member.full_name as actor_full_name
    from member_name_changes
    left join members as target_member on target_member.id = member_name_changes.member_id
    left join members as actor_member on actor_member.id = member_name_changes.changed_by
    order by member_name_changes.changed_at desc
    limit ${Math.max(1, Math.min(limit, 300))}
  `;

  return rows
    .map((row) => {
      if (
        row.change_source !== "self_service" &&
        row.change_source !== "admin_update" &&
        row.change_source !== "system"
      ) {
        return null;
      }

      return {
        id: Number.parseInt(String(row.id), 10),
        memberId: row.member_id,
        previousFullName: row.previous_full_name,
        newFullName: row.new_full_name,
        changeSource: row.change_source,
        changedAt: row.changed_at,
        targetEmail: row.target_email,
        targetFullName: row.target_full_name,
        actorEmail: row.actor_email,
        actorFullName: row.actor_full_name,
      } satisfies MemberNameChangeHistory;
    })
    .filter((row): row is MemberNameChangeHistory => row !== null && Number.isFinite(row.id));
}

export async function setMemberApprovalStatus(input: {
  memberId: string;
  approvalStatus: "approved" | "rejected";
  approvedBy: string;
}): Promise<SetMemberApprovalStatusResult> {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const existingRows = await sql<{ approval_status: string }[]>`
    select approval_status
    from members
    where id = ${input.memberId}
    limit 1
  `;

  const existing = existingRows[0];
  if (!existing || !isApprovalStatus(existing.approval_status)) {
    return "member_not_found";
  }

  if (existing.approval_status === input.approvalStatus) {
    return "no_change";
  }

  await sql`
    update members
    set
      approval_status = ${input.approvalStatus},
      approved_by = ${input.approvedBy},
      approved_at = case
        when ${input.approvalStatus} = 'approved' then now()
        else approved_at
      end,
      updated_at = now()
    where id = ${input.memberId}
  `;

  await sql`
    insert into member_admin_actions (
      member_id,
      changed_by,
      action_type,
      previous_value,
      new_value
    )
    values (
      ${input.memberId},
      ${input.approvedBy},
      'approval_status',
      ${existing.approval_status},
      ${input.approvalStatus}
    )
  `;

  return "updated";
}

export async function setMemberRole(input: {
  memberId: string;
  role: "member" | "admin";
  changedBy: string;
}): Promise<SetMemberRoleResult> {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const existingRows = await sql<{ role: string }[]>`
    select role
    from members
    where id = ${input.memberId}
    limit 1
  `;

  const existing = existingRows[0];
  if (!existing || !isMemberRole(existing.role)) {
    return "member_not_found";
  }

  if (existing.role === input.role) {
    return "no_change";
  }

  await sql`
    update members
    set
      role = ${input.role},
      updated_at = now()
    where id = ${input.memberId}
  `;

  await sql`
    insert into member_admin_actions (
      member_id,
      changed_by,
      action_type,
      previous_value,
      new_value
    )
    values (
      ${input.memberId},
      ${input.changedBy},
      'role',
      ${existing.role},
      ${input.role}
    )
  `;

  return "updated";
}

export async function updateMemberProfile(input: {
  memberId: string;
  fullName: string | null;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const fullName = input.fullName?.trim() || null;

  const previousRows = await sql<{ full_name: string | null }[]>`
    select full_name
    from members
    where id = ${input.memberId}
    limit 1
  `;

  const previous = previousRows[0];
  if (!previous) {
    return null;
  }

  const updatedRows = await sql<MemberProfileRow[]>`
    update members
    set
      full_name = ${fullName},
      updated_at = now()
    where id = ${input.memberId}
    returning id, email, full_name, role, approval_status
  `;

  const updated = updatedRows[0];
  if (!updated) {
    return null;
  }

  if ((previous.full_name ?? "") !== (updated.full_name ?? "")) {
    await sql`
      insert into member_name_changes (
        member_id,
        previous_full_name,
        new_full_name,
        changed_by,
        change_source
      )
      values (
        ${input.memberId},
        ${previous.full_name},
        ${updated.full_name},
        ${input.memberId},
        'self_service'
      )
    `;
  }

  return mapMemberProfileRow(updated);
}
