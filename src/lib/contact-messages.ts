import { getSqlClient } from "@/lib/db/client";

type NumericValue = number | string;

export const contactMessageCategories = ["general", "prayer", "support", "event", "other"] as const;
export type ContactMessageCategory = (typeof contactMessageCategories)[number];

export const contactMessageStatuses = ["open", "resolved"] as const;
export type ContactMessageStatus = (typeof contactMessageStatuses)[number];

export type ContactMessage = {
  id: number;
  memberId: string | null;
  senderName: string;
  senderEmail: string;
  category: ContactMessageCategory;
  subject: string;
  messageText: string;
  status: ContactMessageStatus;
  resolvedAt: string | null;
  createdAt: string;
};

type ContactMessageRow = {
  id: NumericValue;
  member_id: string | null;
  sender_name: string;
  sender_email: string;
  category: string;
  subject: string;
  message_text: string;
  status: string;
  resolved_at: string | null;
  created_at: string;
};

type ContactMessageInsertRow = {
  id: NumericValue;
};

function toNumber(value: NumericValue) {
  if (typeof value === "number") {
    return value;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeLimit(limit: number, max: number) {
  return Math.max(1, Math.min(limit, max));
}

export function isContactMessageCategory(value: string): value is ContactMessageCategory {
  return (contactMessageCategories as readonly string[]).includes(value);
}

function isContactMessageStatus(value: string): value is ContactMessageStatus {
  return (contactMessageStatuses as readonly string[]).includes(value);
}

function mapContactMessageRow(row: ContactMessageRow): ContactMessage | null {
  if (!isContactMessageCategory(row.category) || !isContactMessageStatus(row.status)) {
    return null;
  }

  return {
    id: toNumber(row.id),
    memberId: row.member_id,
    senderName: row.sender_name,
    senderEmail: row.sender_email,
    category: row.category,
    subject: row.subject,
    messageText: row.message_text,
    status: row.status,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
  };
}

export async function createContactMessage(input: {
  memberId: string;
  senderName: string;
  senderEmail: string;
  category: ContactMessageCategory;
  subject: string;
  messageText: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<ContactMessageInsertRow[]>`
    insert into contact_messages (
      member_id,
      sender_name,
      sender_email,
      category,
      subject,
      message_text,
      status
    )
    values (
      ${input.memberId},
      ${input.senderName},
      ${input.senderEmail},
      ${input.category},
      ${input.subject},
      ${input.messageText},
      'open'
    )
    returning id
  `;

  return toNumber(rows[0].id);
}

export async function listContactMessagesForMember(memberId: string, limit = 50) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<ContactMessageRow[]>`
    select
      id,
      member_id,
      sender_name,
      sender_email,
      category,
      subject,
      message_text,
      status,
      resolved_at,
      created_at
    from contact_messages
    where member_id = ${memberId}
    order by created_at desc
    limit ${normalizeLimit(limit, 200)}
  `;

  return rows
    .map(mapContactMessageRow)
    .filter((row): row is ContactMessage => row !== null);
}

export async function listOpenContactMessagesForAdmin(limit = 120) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const rows = await sql<ContactMessageRow[]>`
    select
      id,
      member_id,
      sender_name,
      sender_email,
      category,
      subject,
      message_text,
      status,
      resolved_at,
      created_at
    from contact_messages
    where status = 'open'
    order by created_at asc
    limit ${normalizeLimit(limit, 400)}
  `;

  return rows
    .map(mapContactMessageRow)
    .filter((row): row is ContactMessage => row !== null);
}

export async function listContactMessagesForAdmin(
  limit = 200,
  status: ContactMessageStatus | "all" = "all",
) {
  const sql = getSqlClient();
  if (!sql) {
    return null;
  }

  const normalizedStatus =
    status === "open" || status === "resolved" ? status : "all";
  const normalizedLimit = normalizeLimit(limit, 600);

  const rows =
    normalizedStatus === "all"
      ? await sql<ContactMessageRow[]>`
          select
            id,
            member_id,
            sender_name,
            sender_email,
            category,
            subject,
            message_text,
            status,
            resolved_at,
            created_at
          from contact_messages
          order by created_at desc
          limit ${normalizedLimit}
        `
      : await sql<ContactMessageRow[]>`
          select
            id,
            member_id,
            sender_name,
            sender_email,
            category,
            subject,
            message_text,
            status,
            resolved_at,
            created_at
          from contact_messages
          where status = ${normalizedStatus}
          order by created_at desc
          limit ${normalizedLimit}
        `;

  return rows
    .map(mapContactMessageRow)
    .filter((row): row is ContactMessage => row !== null);
}

export async function markContactMessageResolved(input: {
  messageId: number;
  resolvedByMemberId: string;
}) {
  const sql = getSqlClient();
  if (!sql) {
    throw new Error("DATABASE_UNAVAILABLE");
  }

  const rows = await sql<{ id: NumericValue }[]>`
    update contact_messages
    set
      status = 'resolved',
      resolved_by = ${input.resolvedByMemberId},
      resolved_at = now()
    where id = ${input.messageId}
      and status = 'open'
    returning id
  `;

  return rows.length > 0;
}

