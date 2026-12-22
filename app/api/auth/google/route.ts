import { NextResponse } from "next/server";
import {
  buildGoogleAuthorizeUrl,
  googleAuthEnabled,
  storeGoogleState,
} from "@/lib/auth/google-oauth";
import { env } from "@/lib/env";

export async function GET() {
  if (!googleAuthEnabled()) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", env.appUrl));
  }
  const { url, state } = buildGoogleAuthorizeUrl();
  await storeGoogleState(state);
  return NextResponse.redirect(url);
}
