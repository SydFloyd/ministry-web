export const SESSION_COOKIE = "amm_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export const approvalStatuses = ["pending", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof approvalStatuses)[number];

export const memberRoles = ["member", "admin"] as const;
export type MemberRole = (typeof memberRoles)[number];

export function isApprovalStatus(value: string | undefined): value is ApprovalStatus {
  return approvalStatuses.includes((value ?? "") as ApprovalStatus);
}

export function isMemberRole(value: string | undefined): value is MemberRole {
  return memberRoles.includes((value ?? "") as MemberRole);
}
