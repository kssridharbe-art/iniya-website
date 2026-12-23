import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSessionToken, sessionCookie } from "@/lib/auth/session";
import type { AppUser } from "@/types";

export async function getCurrentUser(): Promise<AppUser | null> {
  const store = await cookies();
  const token = store.get(sessionCookie.name)?.value;
  if (!token) return null;
  const session = await readSessionToken(token);
  return session?.user ?? null;
}

export async function requireUser(): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Every signed-in user can view and edit every project. Role and assigned
 * project IDs are kept for display only.
 */
export function canAccessProject(_user: AppUser, _projectId: string): boolean {
  return true;
}

export function canWrite(_user: AppUser): boolean {
  return true;
}

export function canManageProjects(_user: AppUser): boolean {
  return true;
}
