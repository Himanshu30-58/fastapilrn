import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import { LayoutGrid, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "ADMIN" ? "/admin" : "/");
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-4 py-10">
      {/* Living floating glow orbs */}
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-500/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-float-delayed pointer-events-none absolute -bottom-28 -right-24 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute right-1/4 top-1/4 h-56 w-56 rounded-full bg-fuchsia-500/15 blur-3xl"
      />

      <div className="animate-fade-in-up relative z-10 w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="animate-shimmer mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-xl shadow-indigo-500/35 ring-1 ring-white/25">
            <LayoutGrid className="h-7 w-7" />
          </div>
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-indigo-200 backdrop-blur">
            <Sparkles className="h-3 w-3 text-emerald-300" />
            Live IST Tracker · DD/MM/YY
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Lobby Slot Tracker
          </h1>
          <p className="mt-1.5 text-sm text-indigo-200/80">
            Record daily slots seamlessly or manage live profits
          </p>
        </div>

        <div className="rounded-3xl border border-white/15 bg-white/95 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl">
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-indigo-200/60">
          Synced in real time · India Standard Time (Asia/Kolkata)
        </p>
      </div>
    </main>
  );
}
