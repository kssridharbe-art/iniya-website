import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hashPassword } from "@/lib/auth/password";
import { getUsers, setUserPassword } from "@/lib/data";
import { env } from "@/lib/env";

/**
 * Set a user's password.
 * - Admin: may set anyone's password.
 * - Any signed-in user: may set their own.
 * - Bootstrap admin (BOOTSTRAP_ADMIN_EMAIL): may set theirs while the cell is
 *   still empty.
 */
export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || password.length < 8) {
    return NextResponse.json(
      { error: "Email and a password of at least 8 characters are required" },
      { status: 400 },
    );
  }

  const current = await getCurrentUser();

  try {
    const users = await getUsers();
    const target = users.find((u) => u.email.toLowerCase() === email && u.active);
    if (!target) {
      return NextResponse.json({ error: "No active user with that email" }, { status: 404 });
    }

    if (!current) {
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    }

    const isAdmin = current.role === "Admin";
    const isSelf = current.email.toLowerCase() === email;
    const isBootstrap =
      !!env.bootstrapAdminEmail &&
      email === env.bootstrapAdminEmail &&
      !target.passwordHash;

    if (!isAdmin && !isSelf && !isBootstrap) {
      return NextResponse.json(
        { error: "Only an Admin can set another user's password" },
        { status: 403 },
      );
    }

    const ok = await setUserPassword(email, hashPassword(password));
    if (!ok) {
      return NextResponse.json({ error: "Could not update the workbook" }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Set password failed", e);
    return NextResponse.json({ error: "Could not reach the workbook" }, { status: 502 });
  }
}
