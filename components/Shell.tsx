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
    <div className="mx-auto max-w-3xl p-4 pb-24">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Anitha Company Tracker</h1>
          <p className="muted text-xs">
            {user.fullName} · {user.role}
          </p>
        </div>
        <form action="/api/auth/logout" method="post">
          <button className="btn text-sm" type="submit">
            Sign out
          </button>
        </form>
      </header>

      <nav className="mb-4 grid grid-cols-4 gap-2">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`btn px-2 py-2 text-center text-xs ${
              active === item.href ? "btn-primary" : ""
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {children}
    </div>
  );
}
