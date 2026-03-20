# New Client Checklist

Use this checklist to spin up a new church/ministry site from this codebase with minimal edits.

## 1. Set Environment Values

In `.env.local` (and in your deployment provider env UI), set:

- `NEXT_PUBLIC_SITE_NAME`
- `NEXT_PUBLIC_SITE_SHORT_NAME`
- `NEXT_PUBLIC_SITE_TAGLINE`
- `NEXT_PUBLIC_SITE_LOGO_PATH`
- `NEXT_PUBLIC_SITE_LOGO_ALT`
- `NEXT_PUBLIC_SITE_METADATA_BASE_URL`
- `SITE_CONTACT_INFO_EMAIL`
- `SITE_CONTACT_DEVELOPERS_EMAIL`
- `DATABASE_URL`
- `DATABASE_SSL` (`require` for Neon)
- `AUTH_SESSION_SECRET` (32+ chars)
- Optional: `INITIAL_ADMIN_EMAIL`
- Optional: `PROTECTED_ADMIN_EMAIL`

## 2. Run Migrations / Init Schema

- `npm install`
- `npm run db:init`

This applies `db/schema.sql`, including `site_settings`.

## 3. Sync Branding Into Database

- `npm run site:sync-settings`

This writes env branding/contact settings into the `site_settings` singleton row.

## 4. Upload Branding Assets

- Put logo files in `public/images/`
- Ensure `NEXT_PUBLIC_SITE_LOGO_PATH` matches the uploaded file path
- Replace `public/images/shofar.png` (favicon source) if desired

## 5. Create Initial Admin

Preferred:

- Set `INITIAL_ADMIN_EMAIL` before first signup
- Sign up with that email

Alternate:

- `npm run admin:promote -- leader@example.org`

## 6. DNS + Domain + Email

- Point domain to deployment target (for example, Vercel)
- Configure SSL (automatic on Vercel)
- Configure org email inboxes used in contact settings
- Set SPF/DKIM/DMARC for mail domain health

## 7. Launch Validation

- `npm run check`
- Verify key routes while signed out and signed in:
  - `/`
  - `/sign-in`
  - `/calendar`
  - `/prayer-circle`
  - `/bible-trivia`
  - `/contact`
  - `/admin` (admin only)
