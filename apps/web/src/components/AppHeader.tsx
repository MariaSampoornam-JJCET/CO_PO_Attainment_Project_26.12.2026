import Link from "next/link";
import { logout } from "@/app/actions/auth";
import type { CurrentUser } from "@/lib/auth";

export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold text-indigo-700">CO-PO Attainment</Link>
          <nav className="flex gap-4 text-sm text-slate-600">
            {user.role === "ADMIN" ? (
              <>
                <Link href="/admin/faculty" className="hover:text-slate-900">Faculty accounts</Link>
                <Link href="/admin/courses" className="hover:text-slate-900">Department courses</Link>
                <Link href="/admin/department" className="hover:text-slate-900">Department profile</Link>
              </>
            ) : (
              <Link href="/courses" className="hover:text-slate-900">My courses</Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-600">
            {user.name} <span className="text-slate-400">· {user.department.shortName} · {user.role === "ADMIN" ? "HOD" : "Faculty"}</span>
          </span>
          <form action={logout}><button className="btn-light">Log out</button></form>
        </div>
      </div>
    </header>
  );
}
