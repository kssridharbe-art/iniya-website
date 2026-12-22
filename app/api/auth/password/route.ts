import { NextResponse } from "next/server";
import { createSessionToken, sessionCookie } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { getUsers } from "@/lib/data";
import { env } from "@/lib/env";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  try {
    const users = await getUsers();
    const user = users.find((u) => u.email.toLowerCase() === email && u.active);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Wrong email or password" }, { status: 401 });
    }

    const token = await createSessionToken({
      userId: user.userId,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      assignedProjectIds: user.assignedProjectIds,
      active: user.active,
    });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(sessionCookie.name, token, sessionCookie.options);
    return res;
  } catch (e) {
    console.error("Password login failed", e);
    return NextResponse.json({ error: "Could not reach the workbook" }, { status: 502 });
  }
}
