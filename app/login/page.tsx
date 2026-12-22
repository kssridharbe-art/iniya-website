import { isConfigured } from "@/lib/env";
import { googleAuthEnabled } from "@/lib/auth/google-oauth";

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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-5">
      <div>
        <h1 className="text-2xl font-bold">Anitha Company Tracker</h1>
        <p className="muted mt-1 text-sm">
          Sign in with your company account to enter expenses and receipts, or
          view the project dashboard.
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

      {!configured ? (
        <div className="card">
          <p className="font-semibold">Setup required</p>
          <p className="muted mt-1 text-sm">
            Set the workbook variables in Vercel, then redeploy. For Google
            Sheets: <code>GOOGLE_SHEET_ID</code>,{" "}
            <code>GOOGLE_SERVICE_ACCOUNT_EMAIL</code>,{" "}
            <code>GOOGLE_PRIVATE_KEY</code>. For OneDrive Excel:{" "}
            <code>MICROSOFT_TENANT_ID</code>, <code>MICROSOFT_CLIENT_ID</code>,{" "}
            <code>MICROSOFT_CLIENT_SECRET</code>, <code>ONEDRIVE_DRIVE_ID</code>,{" "}
            <code>ONEDRIVE_WORKBOOK_ITEM_ID</code>. Also set{" "}
            <code>APP_SESSION_SECRET</code>.
          </p>
        </div>
      ) : (
        <>
          {google && (
            <a className="btn btn-primary w-full" href="/api/auth/google">
              Sign in with Google
            </a>
          )}
          <a
            className={`btn w-full ${google ? "" : "btn-primary"}`}
            href="/api/auth/login"
          >
            Sign in with Microsoft
          </a>
        </>
      )}

      <p className="muted text-xs">
        Access is limited to users listed in the workbook Users sheet. Roles:
        Admin, Accountant, Site Engineer.
      </p>
    </main>
  );
}
