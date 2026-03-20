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

export async function setMemberApprovalStatus(input: {
  memberId: string;
  approvalStatus: "approved" | "rejected";
  approvedBy: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const updated = await sql`
    update members
    set
      approval_status = ${input.approvalStatus},
      approved_by = ${input.approvedBy},
      approved_at = now(),
      updated_at = now()
    where id = ${input.memberId}
    returning id
  `;

  return updated.length > 0;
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
