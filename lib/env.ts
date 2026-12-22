function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export const env = {
  get tenantId() {
    return required("MICROSOFT_TENANT_ID");
  },
  get clientId() {
    return required("MICROSOFT_CLIENT_ID");
  },
  get clientSecret() {
    return required("MICROSOFT_CLIENT_SECRET");
  },
  get driveId() {
    return required("ONEDRIVE_DRIVE_ID");
  },
  get workbookItemId() {
    return required("ONEDRIVE_WORKBOOK_ITEM_ID");
  },
  get proofsFolder() {
    return optional("ONEDRIVE_PROOFS_FOLDER", "Anitha Tracker/Proofs");
  },
  get sessionSecret() {
    return required("APP_SESSION_SECRET");
  },
  get allowedEmailDomains() {
    return optional("ALLOWED_EMAIL_DOMAINS")
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
  },
  get bootstrapAdminEmail() {
    return optional("BOOTSTRAP_ADMIN_EMAIL").trim().toLowerCase();
  },
  get appUrl() {
    return optional("APP_URL", "http://localhost:3000").replace(/\/$/, "");
  },
};

export function isConfigured(): boolean {
  const google =
    process.env.GOOGLE_SHEET_ID &&
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_PRIVATE_KEY;
  const onedrive =
    process.env.MICROSOFT_TENANT_ID &&
    process.env.MICROSOFT_CLIENT_ID &&
    process.env.MICROSOFT_CLIENT_SECRET &&
    process.env.ONEDRIVE_DRIVE_ID &&
    process.env.ONEDRIVE_WORKBOOK_ITEM_ID;
  if (process.env.DEMO_MODE === "1") return true;
  return Boolean((google || onedrive) && process.env.APP_SESSION_SECRET);
}
