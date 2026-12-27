import Link from "next/link";
import { ChevronRight, History, TrendingUp } from "lucide-react";
import { requireAdminPage } from "@/lib/auth";
import { getAdminHistoryData } from "@/lib/queries";
import { prisma } from "@/lib/prisma";
import { formatDateDisplay, formatDateDMY } from "@/lib/dates";
import { formatRupees } from "@/lib/profit";
import { ProfitText } from "@/components/Badges";

export const dynamic = "force-dynamic";

export default async function AdminHistoryPage() {
  await requireAdminPage();
  const [days, totalLobbies] = await Promise.all([
    getAdminHistoryData(),
    prisma.lobby.count(),
  ]);

  const totalAllTime = days.reduce((sum, d) => sum + d.totalShare, 0);
  const maxAbsShare = Math.max(1, ...days.map((d) => Math.abs(d.totalShare)));

  return (
    <div className="space-y-5">
      <div className="animate-fade-in-up flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            History
          </h1>
          <p className="text-sm font-medium text-zinc-400">
            Total share for every recorded date (DD/MM/YY). Tap any row for details.
          </p>
        </div>

        {days.length > 0 && (
          <div className="glass-card flex items-center gap-3 rounded-2xl border px-4 py-2.5 shadow-lg shadow-black/50">
            <TrendingUp className="h-4 w-4 text-indigo-400" />
            <div className="text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                All-time share ({days.length}d)
              </span>
              <ProfitText amount={totalAllTime} className="text-base" />
            </div>
          </div>
        )}
      </div>

      {days.length === 0 ? (
        <div className="glass-card animate-fade-in-up rounded-3xl border border-dashed border-white/15 px-6 py-14 text-center">
          <History className="mx-auto mb-2.5 h-9 w-9 text-zinc-600" />
          <p className="font-bold text-zinc-300">No entries recorded yet</p>
          <p className="mt-1 text-sm text-zinc-500">
            Once lobbies are submitted, past dates and profit bars will appear here.
          </p>
        </div>
      ) : (
        <div className="glass-card animate-fade-in-up overflow-hidden rounded-3xl border shadow-xl shadow-black/50">
          <ul className="divide-y divide-white/[0.06]">
            {days.map((day, idx) => {
              const barPct = Math.max(
                4,
                Math.round((Math.abs(day.totalShare) / maxAbsShare) * 100)
              );
              const isLoss = day.totalShare < 0;
              return (
                <li
                  key={day.date}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className="animate-fade-in-up"
                >
                  <Link
                    href={`/admin?date=${day.date}`}
                    className="group flex flex-col gap-2 px-4 py-4 transition-colors hover:bg-white/[0.05] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-extrabold text-white group-hover:text-indigo-300">
                          {formatDateDisplay(day.date)}
                        </p>
                        <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold tabular-nums text-zinc-300">
                          {formatDateDMY(day.date)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {day.uniqueFilledCount} / {totalLobbies} filled
                        {day.extraEntriesCount > 0 && (
                          <span className="font-semibold text-amber-300">
                            {" "}
                            +{day.extraEntriesCount} extra
                          </span>
                        )}
                        {day.cancelledCount > 0 && (
                          <span className="font-semibold text-rose-400">
                            {" "}
                            · {day.cancelledCount} cancelled
                          </span>
                        )}
                        {" · "}Coll.{" "}
                        <span className="font-semibold tabular-nums text-zinc-200">
                          {formatRupees(day.totalCollection, { withSymbol: true })}
                        </span>
                        {" · "}Cost{" "}
                        <span className="font-semibold tabular-nums text-zinc-200">
                          {formatRupees(day.totalCost, { withSymbol: true })}
                        </span>
                      </p>

                      {/* Dynamic relative share bar */}
                      <div className="mt-2 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${barPct}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${
                            isLoss
                              ? "bg-gradient-to-r from-rose-500 to-red-500"
                              : "bg-gradient-to-r from-emerald-400 to-teal-400"
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                          Share
                        </span>
                        <ProfitText amount={day.totalShare} className="text-lg" />
                      </div>
                      <ChevronRight className="h-4 w-4 text-zinc-500 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-indigo-400" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
