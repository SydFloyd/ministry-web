# Architecture Overview

## Goals

- Support both public and private ministry pages.
- Require signup + approval for protected routes.
- Keep data layer simple and portable.
- Deploy quickly on Vercel while staying transferable.

## App Shape

- Framework: Next.js App Router + TypeScript
- Styling: global CSS tokens + component classes
- Data storage: Postgres + public KJV API fallback for verse previews
- Deployment target: Vercel or any Node-compatible host

## Route Design

- Public routes:
  - `/`
  - `/sign-in`
  - `/pending-approval`
- Protected routes:
  - `/` (member dashboard when approved)
  - member feature pages (for example `/prayer-circle`, `/bible-trivia`, `/calendar`)
  - `/admin`

Route protection is enforced in `src/proxy.ts`.

## Auth and Approval Foundation

Current auth flow is database-backed:

- members are stored in `members`
- password hashes are stored in `member_credentials`
- login issues a signed session cookie (`amm_session`)
- session claims include role and approval status

Auth routes:

- `/api/auth/signup`
- `/api/auth/signin`
- `/api/auth/signout`

Authorization rules:

- `member`: can access member routes and view published content
- `admin`: can access admin routes and manage content
- non-approved users are redirected to `/pending-approval`

## Verse Preview Pipeline

1. `ScriptureText` scans text for verse references.
2. Hover/focus on a reference requests `/api/verses/[reference]?translation=kjv`.
3. `getVerse()` checks `bible_verses` table first.
4. If DB is unavailable or row is missing, it calls the public API.
5. Public API results are cached into `bible_verses` for future DB-fast lookups.
6. If public API fails, seed data is returned.

## Data Model

Base schema is in `db/schema.sql` and covers:

- membership and approvals
- credentials and session-backed auth
- news publishing
- prayer requests
- encouragement wall + polls
- weekly trivia
- calendar/events
- birthdays and anniversaries

## Ownership Transfer Readiness

- Code and schema are standard TypeScript + SQL.
- No proprietary lock-in is required.
- Deployment and environment variables are documented in `README.md`.
