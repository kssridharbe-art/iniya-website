import { isConfigured } from "@/lib/env";

const ERROR_TEXT: Record<string, string> = {
  not_configured:
    "The workbook connection is not configured yet. Add the Microsoft and OneDrive environment variables in Vercel, then redeploy.",
  denied: "Microsoft sign-in was cancelled.",
  invalid_request: "The sign-in response was incomplete. Try again.",
  state_mismatch: "The sign-in session expired. Try again.",
  no_email: "Your Microsoft account did not return an email address.",
  domain_not_allowed: "Your email domain is not allowed to use this app.",
  not_authorized:
    "Your Microsoft account is not listed in the workbook Users sheet. Ask an admin to add you.",
  callback_failed: "Sign-in failed. Try again, or contact the admin.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const configured = isConfigured();
  const message = error ? ERROR_TEXT[error] ?? "Sign-in failed." : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-5">
      <div>
        <h1 className="text-2xl font-bold">Anitha Company Tracker</h1>
        <p className="muted mt-1 text-sm">
          Sign in with your company Microsoft account to enter expenses and
          receipts, or view the project dashboard.
        </p>
      </div>

      {message && (
        <div
          className="card"
          style={{ borderColor: "var(--bad)", color: "var(--bad)" }}
          role="alert"
        >
          {message}
        </div>
      )}

      {configured ? (
        <a className="btn btn-primary w-full" href="/api/auth/login">
          Sign in with Microsoft
        </a>
      ) : (
        <div className="card">
          <p className="font-semibold">Setup required</p>
          <p className="muted mt-1 text-sm">
            Set <code>MICROSOFT_TENANT_ID</code>, <code>MICROSOFT_CLIENT_ID</code>,{" "}
            <code>MICROSOFT_CLIENT_SECRET</code>, <code>ONEDRIVE_DRIVE_ID</code>,{" "}
            <code>ONEDRIVE_WORKBOOK_ITEM_ID</code> and{" "}
            <code>APP_SESSION_SECRET</code> in Vercel, then redeploy.
          </p>
        </div>
      )}

      <p className="muted text-xs">
        Access is limited to users listed in the workbook Users sheet. Roles:
        Admin, Accountant, Site Engineer.
      </p>
    </main>
  );
}
