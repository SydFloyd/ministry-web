# Ministry Web Starter

Mission-aligned scaffold for a church or ministry site focused on prayer, Scripture, and fellowship.

This project is intentionally structured for:

- public and private pages in one app
- approval-based member access
- KJV verse hover previews via API (with database/seed fallback)
- easy Vercel deployment now and ownership transfer later

## Getting Started

Install dependencies and run the app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Why This Stack

This scaffold uses Next.js (App Router) + TypeScript because it handles:

- mixed public/private routes cleanly
- server-side protection with proxy
- API routes for future client integrations
- Vercel deployment with low overhead
- long-term handoff with standard TypeScript + Postgres

## Environment

Copy `.env.example` into `.env.local`.

Minimum local setup:

- set `DATABASE_URL` to enable auth and content data
- set `AUTH_SESSION_SECRET` with at least 32 characters
- set branding/contact vars for your organization:
  - `NEXT_PUBLIC_SITE_NAME`
  - `NEXT_PUBLIC_SITE_SHORT_NAME`
  - `NEXT_PUBLIC_SITE_TAGLINE`
  - `NEXT_PUBLIC_SITE_LOGO_PATH`
  - `NEXT_PUBLIC_SITE_LOGO_ALT`
  - `NEXT_PUBLIC_SITE_METADATA_BASE_URL`
  - `SITE_CONTACT_INFO_EMAIL`
  - `SITE_CONTACT_DEVELOPERS_EMAIL`
- optional: set `KJV_API_BASE_URL` (defaults to `https://bible-api.com`)
- optional: set `INITIAL_ADMIN_EMAIL` for first admin bootstrap
- optional: set `PROTECTED_ADMIN_EMAIL` to prevent demotion of a protected admin account

To persist branding values in the database after `db:init`, run:

- `npm run site:sync-settings`

## Deployment (Vercel)

1. Import repo in Vercel.
2. Set `DATABASE_URL` and optional `DATABASE_SSL`.
3. Set `AUTH_SESSION_SECRET` (32+ chars).
4. Optionally set `INITIAL_ADMIN_EMAIL` for initial admin bootstrap.
5. Optionally set `PROTECTED_ADMIN_EMAIL` to lock one admin account from demotion.
6. Deploy.

## Handoff and Governance

For long-term transfer to ministry ownership, see:

- `PROJECT_ALIGNMENT.md`
- `docs/ARCHITECTURE.md`
- `docs/HANDOFF.md`
- `docs/ROADMAP.md`
- `docs/NEW_CLIENT_CHECKLIST.md`

## Helpful Commands

- `npm run dev` start local server
- `npm run lint` run lint checks
- `npm run build` validate production build
- `npm run check` lint + build
- `npm run db:init` apply `db/schema.sql` to current `DATABASE_URL`
- `npm run admin:promote -- leader@example.org` promote an existing member to approved admin
- `npm run site:sync-settings` sync branding/contact env values into `site_settings`
