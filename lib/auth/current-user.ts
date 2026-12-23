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
 * Access levels:
 * - Viewer: can see every project, dashboard and documents, but cannot edit.
 * - Admin / Accountant / Site Engineer: full edit (projects, entries, splits,
 *   documents, uploads).
 */
export function canAccessProject(_user: AppUser, _projectId: string): boolean {
  return true;
}

export function canWrite(user: AppUser): boolean {
  return user.role !== "Viewer";
}

export function canManageProjects(user: AppUser): boolean {
  return user.role !== "Viewer";
}

export function canManageUsers(user: AppUser): boolean {
  return user.role === "Admin";
}
