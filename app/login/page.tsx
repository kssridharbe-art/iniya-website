import { isConfigured } from "@/lib/env";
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

              <p className="text-center text-[11px] text-slate-500">
                Use the email listed for you in the workbook Users sheet.
              </p>
            </>
          )}

          <InstallApp />

          <a
            href="/download/iniya-tracker.apk"
            download
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#22304a] px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-emerald-400/40 hover:text-emerald-300"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
            Download Android APK
          </a>
          <p className="mt-1.5 text-center text-[10px] text-slate-500">
            Android only. Open the file on your phone to install it.
          </p>

          <p className="mt-8 text-center text-[11px] text-slate-500">
            © Iniya Enterprises · Confidential
          </p>
        </div>
      </section>
    </div>
  );
}
