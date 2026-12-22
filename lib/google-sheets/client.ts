import { SignJWT, importPKCS8 } from "jose";

const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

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
  // Vercel stores the key with literal \n escapes; restore real newlines.
  return v.includes("\\n") ? v.replace(/\\n/g, "\n") : v;
}

export function sheetId(): string {
  const v = process.env.GOOGLE_SHEET_ID;
  if (!v) throw new Error("Missing GOOGLE_SHEET_ID");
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

async function sheetsFetch(
  path: string,
  init: RequestInit = {},
  retries = 3,
): Promise<Response> {
  const token = await getAccessToken();
  const url = path.startsWith("http") ? path : `${SHEETS_BASE}/${sheetId()}${path}`;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      cache: "no-store",
    });

    if (res.ok) return res;

    // 429 / 5xx are transient quota or backend errors.
    if ([429, 500, 502, 503, 504].includes(res.status) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      continue;
    }

    const text = await res.text();
    throw new Error(
      `Sheets ${init.method ?? "GET"} ${path} failed (${res.status}): ${text.slice(0, 400)}`,
    );
  }

  throw new Error("Sheets request exhausted retries");
}

export interface SheetValues {
  values: unknown[][];
}

/** Create a sheet tab if it does not exist yet. Returns true if created. */
export async function ensureSheet(title: string): Promise<boolean> {
  const res = await sheetsFetch("?fields=sheets.properties.title");
  const json = (await res.json()) as {
    sheets?: { properties?: { title?: string } }[];
  };
  const exists = (json.sheets ?? []).some(
    (s) => (s.properties?.title ?? "") === title,
  );
  if (exists) return false;

  await sheetsFetch(":batchUpdate", {
    method: "POST",
    body: JSON.stringify({
      requests: [{ addSheet: { properties: { title } } }],
    }),
  });
  return true;
}

export async function getValues(range: string): Promise<unknown[][]> {
  const res = await sheetsFetch(
    `/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE&majorDimension=ROWS`,
  );
  const json = (await res.json()) as SheetValues;
  return json.values ?? [];
}

export async function appendValues(range: string, values: unknown[][]): Promise<void> {
  await sheetsFetch(
    `/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      body: JSON.stringify({ values }),
    },
  );
}

export async function updateValues(range: string, values: unknown[][]): Promise<void> {
  await sheetsFetch(
    `/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      body: JSON.stringify({ values }),
    },
  );
}
