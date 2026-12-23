import { NextResponse } from "next/server";
import { getCurrentUser, canManageUsers } from "@/lib/auth/current-user";
import { setUserRole } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import type { Role } from "@/types";

const ROLES: Role[] = ["Admin", "Accountant", "Site Engineer", "Viewer"];

/**
 * Change a user's access level.
 * Admin / Accountant / Site Engineer = full edit.
 * Viewer = can see everything, cannot edit or upload.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageUsers(user)) {
    return NextResponse.json({ error: "Only an Admin can change access" }, { status: 403 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "Workbook not configured" }, { status: 503 });
  }

  let body: { email?: string; role?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const email = (body.email ?? "").trim().toLowerCase();
  const role = (body.role ?? "") as Role;
  if (!email || !ROLES.includes(role)) {
    return NextResponse.json({ error: "Email and a valid role are required" }, { status: 400 });
  }

  try {
    const ok = await setUserRole(email, role);
    if (!ok) {
      return NextResponse.json({ error: "No user with that email" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Role update failed", e);
    return NextResponse.json({ error: "Could not update the workbook" }, { status: 502 });
  }
}
