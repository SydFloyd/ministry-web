# Ownership Handoff Checklist

Use this when transferring ownership to the ministry organization.

## 1) Access and Governance

- Move source control ownership to ministry-controlled org/account.
- Add at least two ministry admins to repo + deployment.
- Rotate all previous personal secrets and API keys.

## 2) Deployment Ownership

- Transfer Vercel project ownership to ministry account.
- Verify production domain DNS is owned by ministry.
- Confirm billing contact belongs to ministry leadership.

## 3) Environment and Secrets

- Reissue `DATABASE_URL` under ministry-managed DB account.
- Set `AUTH_SESSION_SECRET` with a ministry-owned 32+ character secret.
- Store secrets only in ministry-controlled secret manager.

## 4) Authentication Integration

- Confirm `members` + `member_credentials` tables are live.
- Enforce approval workflow against `members.approval_status`.
- Add audit logging for approval actions.

## 5) Data Readiness

- Apply `db/schema.sql` in production.
- Seed required baseline records.
- Back up DB and document restore process.

## 6) Operations

- Add uptime checks and error alerting.
- Define who responds to incidents.
- Define a weekly content publishing owner.

## 7) Documentation

- Keep `PROJECT_ALIGNMENT.md` current.
- Keep `docs/ROADMAP.md` updated as priorities change.
- Record architecture decisions in `docs/ARCHITECTURE.md`.
