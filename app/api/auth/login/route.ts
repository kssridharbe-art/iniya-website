import { NextResponse } from "next/server";
import { buildAuthorizeUrl, storeOAuthState } from "@/lib/auth/entra";
import { isConfigured } from "@/lib/env";

export async function GET() {
  if (!isConfigured()) {
    return NextResponse.redirect(new URL("/login?error=not_configured", process.env.APP_URL ?? "http://localhost:3000"));
  }
  const { url, state } = buildAuthorizeUrl();
  await storeOAuthState(state);
  return NextResponse.redirect(url);
}
