import { isConfigured } from "@/lib/env";
import { googleAuthEnabled } from "@/lib/auth/google-oauth";
import { PasswordLoginForm } from "@/components/PasswordLoginForm";
import { InstallApp } from "@/components/InstallApp";

const ERROR_TEXT: Record<string, string> = {
  not_configured:
    "The workbook connection is not configured yet. Add the Google Sheets or Microsoft environment variables in Vercel, then redeploy.",
  google_not_configured:
    "Google sign-in is not configured yet. Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET.",
  denied: "Sign-in was cancelled.",
  invalid_request: "The sign-in response was incomplete. Try again.",
  state_mismatch: "The sign-in session expired. Try again.",
  no_email: "Your account did not return an email address.",
  domain_not_allowed: "Your email domain is not allowed to use this app.",
  not_authorized:
    "Your account is not listed in the workbook Users sheet. Ask an admin to add you.",
  callback_failed: "Sign-in failed. Try again, or contact the admin.",
};

const CHIPS = ["PLAN", "SITE", "COST", "CASH", "AUDIT"];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const configured = isConfigured();
  const google = googleAuthEnabled();
  const message = error ? ERROR_TEXT[error] ?? "Sign-in failed." : null;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      {/* Hero panel */}
      <section className="hero-grid hero-glow relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-white px-3 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/iniya-logo.png"
              alt="Iniya Enterprises"
              className="h-11 w-auto"
            />
          </span>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-200 backdrop-blur">
            Project Control
          </span>
        </div>

        <div className="max-w-xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-300">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Site finance · Chengalpattu &amp; Hosur
          </p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] text-white xl:text-5xl">
            Track every rupee,
            <br />
            <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-emerald-500 bg-clip-text text-transparent">
              on every site, on time.
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-white/80">
            One ledger for site spending and client receipts. Enter from your
            phone, see cash in hand and budget left per project, with the
            workbook kept as the single source of truth.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              ["Excel", "Workbook stays the master"],
              ["Phone", "Enter spend on site"],
              ["Live", "Cash and budget per site"],
            ].map(([title, sub]) => (
              <div
                key={title}
                className="rounded-2xl border border-white/15 bg-white/[0.07] p-4 backdrop-blur-md"
              >
                <p className="text-xl font-bold text-white">{title}</p>
                <p className="mt-1 text-xs text-white/70">{sub}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CHIPS.map((c) => (
            <span
              key={c}
              className="rounded-md border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold tracking-wide text-emerald-200 backdrop-blur"
            >
              {c}
            </span>
          ))}
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="relative flex items-center justify-center px-6 py-12">
        <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="relative w-full max-w-[420px]">
          <div className="mb-8 flex justify-center lg:hidden">
            <span className="rounded-xl bg-white px-4 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/iniya-logo.png"
                alt="Iniya Enterprises"
                className="h-14 w-auto"
              />
            </span>
          </div>

          <h2 className="text-[28px] font-bold tracking-tight text-white">
            Welcome back
          </h2>
          <p className="mt-1.5 text-sm text-slate-400">
            Sign in to Iniya Enterprises Tracker.
          </p>

          {message && (
            <div
              className="mt-6 rounded-xl border px-4 py-3 text-sm"
              style={{
                borderColor: "var(--bad)",
                color: "var(--bad)",
                background: "rgba(251,113,133,0.08)",
              }}
              role="alert"
            >
              {message}
            </div>
          )}

          {process.env.DEMO_MODE === "1" ? (
            <div className="mt-8 space-y-3">
              <PasswordLoginForm />
              <a className="btn w-full rounded-full py-3" href="/api/auth/demo">
                Open demo dashboard
              </a>
              <p className="text-center text-[11px] text-slate-500">
                Demo mode: real workbook snapshot, entries are not saved.
              </p>
            </div>
          ) : !configured ? (
            <div className="mt-6 card">
              <p className="font-semibold">Setup required</p>
              <p className="muted mt-1 text-sm">
                Set the workbook variables in Vercel, then redeploy. Google
                Sheets: <code>GOOGLE_SHEET_ID</code>,{" "}
                <code>GOOGLE_SERVICE_ACCOUNT_EMAIL</code>,{" "}
                <code>GOOGLE_PRIVATE_KEY</code>. OneDrive Excel:{" "}
                <code>MICROSOFT_TENANT_ID</code>,{" "}
                <code>MICROSOFT_CLIENT_ID</code>,{" "}
                <code>MICROSOFT_CLIENT_SECRET</code>,{" "}
                <code>ONEDRIVE_DRIVE_ID</code>,{" "}
                <code>ONEDRIVE_WORKBOOK_ITEM_ID</code>. Also set{" "}
                <code>APP_SESSION_SECRET</code>.
              </p>
            </div>
          ) : (
            <>
              <PasswordLoginForm />

              <div className="my-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                <span className="h-px flex-1 bg-slate-700" />
                or
                <span className="h-px flex-1 bg-slate-700" />
              </div>

              <div className="space-y-3">
                {google && (
                  <a
                    className="btn w-full rounded-full py-3"
                    href="/api/auth/google"
                  >
                    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.7 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
                      <path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.3 0 20 0 24s1 7.7 2.6 10.8l7.8-6.1z" />
                      <path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.5l-7.5-5.8c-2.1 1.4-4.8 2.2-7.7 2.2-6.3 0-11.7-3.7-13.6-9.2l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
                    </svg>
                    Continue with Google
                  </a>
                )}
                <a className="btn w-full rounded-full py-3" href="/api/auth/login">
                  Continue with Microsoft
                </a>
                <p className="text-center text-[11px] text-slate-500">
                  Use the email listed for you in the workbook Users sheet.
                </p>
              </div>
            </>
          )}

          <InstallApp />

          <p className="mt-8 text-center text-[11px] text-slate-500">
            © Iniya Enterprises · Confidential
          </p>
        </div>
      </section>
    </div>
  );
}
