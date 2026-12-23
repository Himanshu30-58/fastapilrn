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
  {
    href: "/admin/remarks",
    label: "Remarks",
    icon: MessageSquareWarning,
    exact: false,
  },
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
      <header className="glass-header sticky top-0 z-30 border-b border-slate-200/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="group flex items-center gap-2.5">
              <div className="animate-shimmer flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 transition group-hover:scale-105">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-base font-extrabold leading-tight tracking-tight text-slate-900">
                  Lobby Tracker
                </span>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Admin · {username}
                </span>
              </div>
            </Link>

            <nav
              className="hidden items-center gap-1 rounded-2xl bg-slate-100/80 p-1 md:flex"
              aria-label="Admin navigation"
            >
              {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
                const active = isActive(href, exact);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 ${
                      active
                        ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/70"
                        : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                    {href === "/admin/remarks" && pendingRemarksCount > 0 && (
                      <span className="ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 py-0.5 text-[11px] font-extrabold leading-none text-white tabular-nums shadow-sm">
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

      {/* Mobile floating glass bottom tab bar */}
      <nav
        aria-label="Admin mobile navigation"
        className="glass-header fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.12)] md:hidden"
      >
        <div className="grid grid-cols-4 px-2 py-1.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold transition-all duration-200 ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-500 active:scale-95"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {href === "/admin/remarks" && pendingRemarksCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 py-0.5 text-[10px] font-extrabold leading-none text-white tabular-nums shadow">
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
