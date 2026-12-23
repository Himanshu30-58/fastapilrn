import Link from "next/link";
import { ChevronRight, History } from "lucide-react";
import { requireAdminPage } from "@/lib/auth";
import { getAdminHistoryData } from "@/lib/queries";
import { formatDateDisplay } from "@/lib/dates";
import { formatRupees } from "@/lib/profit";
import { ProfitText } from "@/components/Badges";

export const dynamic = "force-dynamic";

export default async function AdminHistoryPage() {
  await requireAdminPage();
  const days = await getAdminHistoryData();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">History</h1>
        <p className="text-sm text-slate-500">
          Total share for every recorded date. Tap a date to open its day view.
        </p>
      </div>

      {days.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <History className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p className="font-semibold text-slate-700">No entries recorded yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Once lobbies are submitted, past dates and profits will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <ul className="divide-y divide-slate-100">
            {days.map((day) => (
              <li key={day.date}>
                <Link
                  href={`/admin?date=${day.date}`}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {formatDateDisplay(day.date)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {day.filledCount} / 8 filled
                      {day.cancelledCount > 0 && (
                        <span className="text-red-600">
                          {" "}
                          · {day.cancelledCount} cancelled
                        </span>
                      )}
                      {" · "}Coll.{" "}
                      <span className="tabular-nums">
                        {formatRupees(day.totalCollection, { withSymbol: true })}
                      </span>
                      {" · "}Cost{" "}
                      <span className="tabular-nums">
                        {formatRupees(day.totalCost, { withSymbol: true })}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Share
                      </span>
                      <ProfitText amount={day.totalShare} className="text-base" />
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
