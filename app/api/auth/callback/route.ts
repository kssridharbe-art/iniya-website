import { NextResponse } from "next/server";
import {
  consumeOAuthState,
  exchangeCodeForToken,
  fetchProfile,
} from "@/lib/auth/entra";
import { createSessionToken, sessionCookie } from "@/lib/auth/session";
import { getUsers } from "@/lib/excel/repository";
import { env } from "@/lib/env";
import type { AppUser } from "@/types";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/login?error=${reason}`, env.appUrl));

  if (error) return fail("denied");
  if (!code || !state) return fail("invalid_request");

  const stored = await consumeOAuthState();
  if (!stored || stored !== state) return fail("state_mismatch");

  try {
    const token = await exchangeCodeForToken(code);
    const profile = await fetchProfile(token.access_token);
    const email = (profile.mail ?? profile.userPrincipalName ?? "").toLowerCase();
    if (!email) return fail("no_email");

    const domains = env.allowedEmailDomains;
    if (domains.length && !domains.some((d) => email.endsWith(`@${d}`))) {
      return fail("domain_not_allowed");
    }

    const users = await getUsers();
    let user: AppUser | undefined = users.find(
      (u) => u.email.toLowerCase() === email && u.active,
    );

    if (!user && env.bootstrapAdminEmail && email === env.bootstrapAdminEmail) {
      user = {
        userId: "USR-BOOTSTRAP",
        fullName: profile.displayName ?? email,
        email,
        role: "Admin",
        assignedProjectIds: ["ALL"],
        active: true,
      };
    }

    if (!user) return fail("not_authorized");

    const sessionToken = await createSessionToken(user);
    const res = NextResponse.redirect(new URL("/dashboard", env.appUrl));
    res.cookies.set(sessionCookie.name, sessionToken, sessionCookie.options);
    return res;
  } catch (e) {
    console.error("Auth callback failed", e);
    return fail("callback_failed");
  }
}
