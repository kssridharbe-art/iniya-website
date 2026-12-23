import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hashPassword } from "@/lib/auth/password";
import { getUsers, setUserPassword } from "@/lib/data";

/**
 * Set a user's password. Any signed-in user may set any user's password.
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

    // Every signed-in user may set any user's password.
    if (!current) {
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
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
