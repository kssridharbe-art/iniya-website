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

export function canAccessProject(user: AppUser, projectId: string): boolean {
  if (user.role === "Admin" || user.role === "Accountant") return true;
  return user.assignedProjectIds.includes(projectId) || user.assignedProjectIds.includes("ALL");
}

export function canWrite(user: AppUser): boolean {
  return user.role === "Admin" || user.role === "Accountant" || user.role === "Site Engineer";
}

export function canManageProjects(user: AppUser): boolean {
  return user.role === "Admin" || user.role === "Accountant";
}
