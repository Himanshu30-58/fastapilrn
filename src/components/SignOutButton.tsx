"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function SignOutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-all duration-150 hover:border-red-200 hover:bg-red-50 hover:text-red-700 active:scale-95 disabled:opacity-60 sm:text-sm ${className}`}
    >
      <LogOut className="h-4 w-4" />
      <span>{loading ? "Exiting…" : "Sign out"}</span>
    </button>
  );
}
