import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie } from "@/lib/auth/session";
import { env } from "@/lib/env";
import type { AppUser } from "@/types";

const DEMO_USER: AppUser = {
  userId: "USR-DEMO",
  fullName: "Demo Admin",
  email: "demo@anitha.local",
  role: "Admin",
  assignedProjectIds: ["ALL"],
  active: true,
};

export async function GET() {
  if (process.env.DEMO_MODE !== "1") {
    return NextResponse.redirect(new URL("/login", env.appUrl));
  }
  const token = await createSessionToken(DEMO_USER);
  const res = NextResponse.redirect(new URL("/dashboard", env.appUrl));
  res.cookies.set(sessionCookie.name, token, sessionCookie.options);
  return res;
}
