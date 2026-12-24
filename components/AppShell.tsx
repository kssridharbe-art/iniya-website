"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { AppUser, Project } from "@/types";

const NAV_MAIN = [
  { href: "/dashboard", label: "Project Storage", icon: "▤" },
  { href: "/transactions/new", label: "Add Entry", icon: "＋" },
  { href: "/transactions", label: "Transactions", icon: "≡" },
  { href: "/payments", label: "Contractor & Payments", icon: "₹" },
  { href: "/projects", label: "Projects", icon: "◈" },
];

const NAV_ADMIN = [
  { href: "/users", label: "User Management", icon: "◉" },
  { href: "/activity", label: "Activity History", icon: "◷" },
];

export function AppShell({
  user,
  projects,
  activeProjectId,
  title,
  children,
}: {
  user: AppUser;
  projects: Project[];
  activeProjectId?: string;
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const active = projects.find((p) => p.projectId === activeProjectId);

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-[#1b2637] bg-[#0a1019]/95 backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            className="rounded-lg border border-[#22304a] px-2.5 py-1.5 text-sm text-slate-300"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            ☰
          </button>
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg bg-white px-2 py-1"
            aria-label="Iniya Enterprises"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/iniya-logo.png"
              alt="Iniya Enterprises"
              className="h-9 w-auto"
            />
          </Link>
          <span className="truncate text-sm font-semibold text-slate-200">
            {title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
          <select
            className="rounded-lg border border-[#22304a] bg-[#0e1624] px-2.5 py-1.5 text-xs text-slate-200"
            value={activeProjectId ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              router.push(v ? `/projects/${v}` : "/dashboard");
            }}
          >
            <option value="">No project open</option>
            {projects.map((p) => (
              <option key={p.projectId} value={p.projectId}>
                {p.projectName}
              </option>
            ))}
          </select>

          {active && (
            <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              {active.projectStatus || "Active"}
            </span>
          )}

          <span className="ml-auto flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
              title="Reload the latest data from the workbook"
            >
              Live
            </button>
            {activeProjectId ? (
              <>
                <a
                  href={`/api/export?projectId=${encodeURIComponent(activeProjectId)}&format=xlsx`}
                  className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
                  title="Download this project as an Excel workbook"
                >
                  Excel
                </a>
                <a
                  href={`/api/export?projectId=${encodeURIComponent(activeProjectId)}&format=pdf`}
                  className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
                  title="Download this project as a PDF summary"
                >
                  PDF
                </a>
              </>
            ) : (
              <>
                <span
                  className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600"
                  title="Open a project to export it"
                >
                  Excel
                </span>
                <span
                  className="rounded-md border border-[#22304a] bg-[#0e1624] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600"
                  title="Open a project to export it"
                >
                  PDF
                </span>
              </>
            )}
            <Link
              href="/plan"
              className={`rounded-md border px-2 py-1 text-[10px] font-semibold uppercase tracking-wider transition ${
                pathname === "/plan"
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                  : "border-[#22304a] bg-[#0e1624] text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300"
              }`}
              title="Planning and scheduling"
            >
              PLAN
            </Link>
          </span>
        </div>
      </header>

      {/* Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`fixed left-0 top-0 z-50 h-full w-[280px] overflow-y-auto border-r border-[#1b2637] bg-[#0b1220] p-4 transition-transform ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-5 flex items-center justify-between">
          <span className="rounded-lg bg-white px-2 py-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/iniya-logo.png"
              alt="Iniya Enterprises"
              className="h-14 w-auto"
            />
          </span>
          <button
            className="rounded-lg border border-[#22304a] px-2 py-1 text-xs text-slate-400"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>

        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
          Planning &amp; Scheduling
        </p>
        <nav className="space-y-1">
          {NAV_MAIN.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                pathname === item.href
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span className="w-4 text-center opacity-70">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <p className="mb-2 mt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
          Admin
        </p>
        <nav className="space-y-1">
          {NAV_ADMIN.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                pathname === item.href
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span className="w-4 text-center opacity-70">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-6 rounded-xl border border-[#1b2637] bg-[#0e1624] p-3">
          <p className="text-sm font-semibold text-slate-200">{user.fullName}</p>
          <p className="text-[11px] text-slate-400">{user.email}</p>
          <p className="mt-1 text-[11px] text-emerald-300">{user.role}</p>
          <form action="/api/auth/logout" method="post" className="mt-2">
            <button className="w-full rounded-lg border border-[#22304a] px-2 py-1.5 text-xs text-slate-300">
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5">{children}</main>
    </div>
  );
}
