import { requireUser, canManageUsers } from "@/lib/auth/current-user";
import { AppShell } from "@/components/AppShell";
import { getProjects, getUsers } from "@/lib/data";
import { isConfigured } from "@/lib/env";
import { RoleSelect } from "@/components/RoleSelect";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const user = await requireUser();

  if (!isConfigured()) {
    return (
      <AppShell user={user} projects={[]} title="User Management">
        <div className="card">Workbook not connected.</div>
      </AppShell>
    );
  }

  let users: Awaited<ReturnType<typeof getUsers>> = [];
  let projects: Awaited<ReturnType<typeof getProjects>> = [];
  try {
    [users, projects] = await Promise.all([getUsers(), getProjects()]);
  } catch (e) {
    console.error("Users load failed", e);
  }

  return (
    <AppShell user={user} projects={projects} title="User Management">
      <h1 className="mb-3 text-2xl font-bold text-white">User Management</h1>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Accounts", String(users.length)],
          ["Active", String(users.filter((u) => u.active).length)],
          ["Admins", String(users.filter((u) => u.role === "Admin").length)],
          [
            "No password set",
            String(users.filter((u) => !u.passwordHash).length),
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4"
          >
            <p className="tabular text-2xl font-bold text-emerald-300">{value}</p>
            <p className="text-[11px] text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {users.map((u) => (
          <section
            key={u.userId}
            className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-100">{u.fullName}</p>
                <p className="text-xs text-slate-400">{u.email}</p>
              </div>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                {u.role}
              </span>
            </div>
            <div className="mt-2">
              <RoleSelect
                email={u.email}
                role={u.role}
                canEdit={canManageUsers(user)}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded-md border border-[#22304a] px-2 py-0.5 text-slate-400">
                {u.active ? "Active" : "Inactive"}
              </span>
              <span className="rounded-md border border-[#22304a] px-2 py-0.5 text-slate-400">
                Projects: {u.assignedProjectIds.join(", ") || "—"}
              </span>
              <span
                className="rounded-md border px-2 py-0.5"
                style={{
                  borderColor: u.passwordHash ? "#10b98155" : "#fb718555",
                  color: u.passwordHash ? "#6ee7b7" : "#fb7185",
                }}
              >
                {u.passwordHash ? "Password set" : "No password"}
              </span>
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
