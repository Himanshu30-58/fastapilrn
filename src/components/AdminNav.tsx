"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  History,
  LayoutGrid,
  MessageSquareWarning,
  Settings,
} from "lucide-react";
import { SignOutButton } from "@/components/SignOutButton";

const NAV_ITEMS = [
  { href: "/admin", label: "Day View", icon: CalendarDays, exact: true },
  { href: "/admin/remarks", label: "Remarks", icon: MessageSquareWarning, exact: false },
  { href: "/admin/history", label: "History", icon: History, exact: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, exact: false },
];

export function AdminNav({
  username,
  pendingRemarksCount,
}: {
  username: string;
  pendingRemarksCount: number;
}) {
  const pathname = usePathname();

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <LayoutGrid className="h-4 w-4" />
              </div>
              <div>
                <span className="block text-base font-bold leading-tight text-slate-900">
                  Lobby Tracker
                </span>
                <span className="block text-xs font-medium text-indigo-600">
                  Admin · {username}
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Admin navigation">
              {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
                const active = isActive(href, exact);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                    {href === "/admin/remarks" && pendingRemarksCount > 0 && (
                      <span className="ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white tabular-nums">
                        {pendingRemarksCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <SignOutButton />
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                  active ? "text-indigo-600" : "text-slate-500"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {href === "/admin/remarks" && pendingRemarksCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                      {pendingRemarksCount}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
