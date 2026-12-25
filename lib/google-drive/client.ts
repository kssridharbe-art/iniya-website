import { SignJWT, importPKCS8 } from "jose";

const DRIVE_BASE = "https://www.googleapis.com/drive/v3";
const UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/drive";

interface TokenCache {
  token: string;
  expiresAt: number;
}

let tokenCache: TokenCache | null = null;

function serviceAccountEmail(): string {
  const v = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  if (!v) throw new Error("Missing GOOGLE_SERVICE_ACCOUNT_EMAIL");
  return v;
}

function privateKey(): string {
  const v = process.env.GOOGLE_PRIVATE_KEY;
  if (!v) throw new Error("Missing GOOGLE_PRIVATE_KEY");
  return v.includes("\\n") ? v.replace(/\\n/g, "\n") : v;
}

/**
 * Folder that uploaded PO / invoice files are stored in.
 *
 * A service account has no Drive storage quota of its own, so it cannot own
 * uploaded files. The folder must be created by a person in the company Drive
 * and shared with the service account email as Editor; its id goes here.
 */
/**
 * Default folder shared by the company for uploaded PO / invoice files.
 * Used when GOOGLE_DRIVE_FOLDER_ID is not set in the environment.
 */
const DEFAULT_DRIVE_FOLDER_ID = "1ueLMJi4c4P7L_Nuzr3Mhjjk8mDejU-z_";

export function driveFolderId(): string {
  const v =
    (process.env.GOOGLE_DRIVE_FOLDER_ID ?? "").trim() || DEFAULT_DRIVE_FOLDER_ID;
  if (!v) {
    throw new Error(
      "GOOGLE_DRIVE_FOLDER_ID is not set. Create a folder in Google Drive, share it with the service account email as Editor, and set GOOGLE_DRIVE_FOLDER_ID to the folder id (the part after /folders/ in its URL).",
    );
  }
  return v;
}

async function getAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (tokenCache && tokenCache.expiresAt > now + 60) return tokenCache.token;

  const key = await importPKCS8(privateKey(), "RS256");
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(serviceAccountEmail())
    .setAudience(TOKEN_URL)
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google token request failed (${res.status}): ${text.slice(0, 300)}`);
  }

  const json = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: json.access_token, expiresAt: now + json.expires_in };
  return tokenCache.token;
}

async function driveFetch(
  url: string,
  init: RequestInit = {},
  retries = 3,
): Promise<Response> {
  const token = await getAccessToken();

  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
      cache: "no-store",
    });

    if (res.ok) return res;

    if ([429, 500, 502, 503, 504].includes(res.status) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      continue;
    }

    const text = await res.text();
    throw new Error(
      `Drive ${init.method ?? "GET"} failed (${res.status}): ${text.slice(0, 400)}`,
    );
  }

  throw new Error("Drive request exhausted retries");
}

/**
 * Upload one file into the documents folder. Returns the Drive file id and
 * the web link for the sheet.
 */
export async function uploadFile(
  bytes: Buffer,
  fileName: string,
  mime: string,
): Promise<{ id: string; link: string }> {
  const boundary = `----iniya${Date.now().toString(36)}`;
  const metadata = JSON.stringify({
    name: fileName,
    parents: [driveFolderId()],
  });

  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    ),
    Buffer.from(
      `--${boundary}\r\nContent-Type: ${mime || "application/octet-stream"}\r\n\r\n`,
    ),
    bytes,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);

  const res = await driveFetch(
    `${UPLOAD_BASE}/files?uploadType=multipart&fields=id,webViewLink`,
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  const json = (await res.json()) as { id: string; webViewLink?: string };
  return {
    id: json.id,
    link: json.webViewLink ?? `https://drive.google.com/file/d/${json.id}/view`,
  };
}

/** Download a file's bytes. */
export async function downloadFile(
  id: string,
): Promise<{ bytes: Buffer; mime: string; fileName: string }> {
  const res = await driveFetch(`${DRIVE_BASE}/files/${encodeURIComponent(id)}?alt=media`);
  const bytes = Buffer.from(await res.arrayBuffer());

  const metaRes = await driveFetch(
    `${DRIVE_BASE}/files/${encodeURIComponent(id)}?fields=name,mimeType`,
  );
  const meta = (await metaRes.json()) as { name?: string; mimeType?: string };
  return {
    bytes,
    mime: meta.mimeType || "application/octet-stream",
    fileName: meta.name || id,
  };
}

/** Delete a file. Missing files are ignored. */
export async function deleteFile(id: string): Promise<void> {
  const token = await getAccessToken();
  const res = await fetch(`${DRIVE_BASE}/files/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.ok || res.status === 404) return;
  const text = await res.text();
  throw new Error(`Drive DELETE failed (${res.status}): ${text.slice(0, 300)}`);
}
