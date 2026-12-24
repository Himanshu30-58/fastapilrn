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
      className={`inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-zinc-200 transition-all duration-150 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300 active:scale-95 disabled:opacity-60 sm:text-sm ${className}`}
    >
      <LogOut className="h-4 w-4" />
      <span>{loading ? "Exiting…" : "Sign out"}</span>
    </button>
  );
}
