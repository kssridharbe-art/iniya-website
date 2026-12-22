import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { env } from "@/lib/env";

const STATE_COOKIE = "anitha_oauth_state";

export function buildAuthorizeUrl(): { url: string; state: string } {
  const state = randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: env.clientId,
    response_type: "code",
    redirect_uri: `${env.appUrl}/api/auth/callback`,
    response_mode: "query",
    scope: "openid profile email User.Read",
    state,
  });
  return {
    url: `https://login.microsoftonline.com/${env.tenantId}/oauth2/v2.0/authorize?${params.toString()}`,
    state,
  };
}

export async function storeOAuthState(state: string): Promise<void> {
  const store = await cookies();
  store.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
}

export async function consumeOAuthState(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(STATE_COOKIE)?.value ?? null;
  store.delete(STATE_COOKIE);
  return value;
}

interface TokenResponse {
  access_token: string;
  id_token?: string;
}

export async function exchangeCodeForToken(code: string): Promise<TokenResponse> {
  const body = new URLSearchParams({
    client_id: env.clientId,
    client_secret: env.clientSecret,
    code,
    redirect_uri: `${env.appUrl}/api/auth/callback`,
    grant_type: "authorization_code",
    scope: "openid profile email User.Read",
  });

  const res = await fetch(
    `https://login.microsoftonline.com/${env.tenantId}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token exchange failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return (await res.json()) as TokenResponse;
}

export interface GraphProfile {
  mail?: string;
  userPrincipalName?: string;
  displayName?: string;
}

export async function fetchProfile(accessToken: string): Promise<GraphProfile> {
  const res = await fetch("https://graph.microsoft.com/v1.0/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to read Microsoft profile");
  return (await res.json()) as GraphProfile;
}
