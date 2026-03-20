import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Sign In",
};

type SignInPageProps = {
  searchParams: Promise<{
    error?: string;
    notice?: string;
    next?: string;
  }>;
};

const errorMessages: Record<string, string> = {
  missing_credentials: "Please enter both email and password.",
  invalid_credentials: "Email or password was not recognized.",
  missing_signup_fields: "Please complete all signup fields.",
  invalid_email: "Please provide a valid email address.",
  password_too_short: "Password must be at least 10 characters.",
  password_mismatch: "Password and confirmation did not match.",
  email_exists: "That email already has an account. Please sign in instead.",
  name_too_long: "Name must be 120 characters or fewer.",
  invalid_birth_date: "Please provide a valid birthday that is not in the future.",
  database_unavailable: "Authentication database is not configured yet.",
  database_not_initialized: "Database schema is not initialized. Run: npm run db:init",
  database_permission_denied:
    "Database user lacks permission to create/read required tables in public schema.",
  auth_config_error: "Session secret is not configured correctly.",
  signup_failed: "We could not complete signup. Please try again.",
};

const noticeMessages: Record<string, string> = {
  signed_out: "You have been signed out.",
  signup_submitted: "Signup received. A ministry admin will review your access.",
  bootstrap_admin_created:
    "Admin bootstrap account created. You have immediate admin access.",
};

function resolvePath(candidate: string, fallback: string) {
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return candidate;
  }

  return fallback;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const safeNext = resolvePath(params.next ?? "", "/");
  const todayIso = new Date().toISOString().slice(0, 10);
  const errorMessage = params.error ? errorMessages[params.error] : null;
  const noticeMessage = params.notice ? noticeMessages[params.notice] : null;

  return (
    <div className="page-wrap">
      <SiteHeader />

      <main className="content-shell">
        <section className="panel">
          <h1>Member Access</h1>
          <p className="muted">
            Public pages can remain open, while private pages require sign-up and ministry
            approval.
          </p>

          <ul className="inline-list">
            <li>Member routes require secure sign-in.</li>
            <li>Approval is represented as pending, approved, or rejected.</li>
            <li>Admins publish and manage content while members view and participate.</li>
          </ul>
        </section>

        {errorMessage ? <section className="panel auth-alert error">{errorMessage}</section> : null}
        {noticeMessage ? (
          <section className="panel auth-alert notice">{noticeMessage}</section>
        ) : null}

        <section className="auth-grid">
          <article className="panel">
            <h2>Sign In</h2>
            <p className="muted">Existing members and admins can sign in here.</p>

            <form className="auth-form" action="/api/auth/signin" method="post">
              <input type="hidden" name="next" value={safeNext} />

              <label className="auth-label" htmlFor="signin-email">
                Email
              </label>
              <input
                className="auth-input"
                id="signin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
              />

              <label className="auth-label" htmlFor="signin-password">
                Password
              </label>
              <input
                className="auth-input"
                id="signin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />

              <button className="button primary" type="submit">
                Sign In
              </button>
            </form>
          </article>

          <article className="panel">
            <h2>Request Access</h2>
            <p className="muted">
              New members can create an account. Access stays pending until approved by leadership.
            </p>

            <form className="auth-form" action="/api/auth/signup" method="post">
              <label className="auth-label" htmlFor="signup-full-name">
                Full Name
              </label>
              <input
                className="auth-input"
                id="signup-full-name"
                name="fullName"
                type="text"
                autoComplete="name"
                maxLength={120}
              />

              <label className="auth-label" htmlFor="signup-email">
                Email
              </label>
              <input
                className="auth-input"
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                required
              />

              <label className="auth-label" htmlFor="signup-birth-date">
                Birthday (Optional)
              </label>
              <input
                className="auth-input"
                id="signup-birth-date"
                name="birthDate"
                type="date"
                autoComplete="bday"
                max={todayIso}
              />

              <label className="auth-label" htmlFor="signup-password">
                Password
              </label>
              <input
                className="auth-input"
                id="signup-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />

              <label className="auth-label" htmlFor="signup-confirm-password">
                Confirm Password
              </label>
              <input
                className="auth-input"
                id="signup-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />

              <button className="button secondary" type="submit">
                Create Account
              </button>
            </form>
          </article>
        </section>
      </main>
    </div>
  );
}
