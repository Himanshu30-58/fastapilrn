import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import { Clock, LayoutGrid, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "ADMIN" ? "/admin" : "/");
  }

  const params = await searchParams;
  const signedOutForIdle = params.reason === "idle";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="animate-fade-in-up relative z-10 w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="animate-shimmer mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-xl shadow-indigo-500/35 ring-1 ring-white/25">
            <LayoutGrid className="h-7 w-7" />
          </div>
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold tracking-wide text-indigo-200 backdrop-blur">
            <Sparkles className="h-3 w-3 text-emerald-400" />
            Live IST Tracker · DD/MM/YY
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Lobby Slot Tracker
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Record daily slots seamlessly or manage live profits
          </p>
        </div>

        <div className="glass-card rounded-3xl border border-white/15 p-6 shadow-2xl shadow-black/80">
          {signedOutForIdle && (
            <div
              role="status"
              className="animate-pop-in mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs font-medium text-amber-200"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                You were automatically signed out after{" "}
                <strong className="text-white">5 minutes</strong> of inactivity.
              </span>
            </div>
          )}
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500">
          Synced in real time · India Standard Time (Asia/Kolkata)
        </p>
      </div>
    </main>
  );
}
