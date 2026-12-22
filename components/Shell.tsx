import Link from "next/link";
import type { AppUser } from "@/types";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/transactions/new", label: "Add entry" },
  { href: "/transactions", label: "History" },
  { href: "/projects", label: "Projects" },
];

export function Shell({
  user,
  active,
  children,
}: {
  user: AppUser;
  active: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-5">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-white px-2 py-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/iniya-logo.png"
              alt="Iniya Enterprises"
              className="h-9 w-auto"
            />
          </span>
          <div>
            <h1 className="text-sm font-bold leading-tight text-white">
              Project Control
            </h1>
            <p className="text-[11px] text-slate-400">
              {user.fullName} · {user.role}
            </p>
          </div>
        </div>
        <form action="/api/auth/logout" method="post">
          <button className="btn px-3 py-1.5 text-xs" type="submit">
            Sign out
          </button>
        </form>
      </header>

      <nav className="mb-5 grid grid-cols-4 gap-1.5">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link ${active === item.href ? "active" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {children}
    </div>
  );
}
