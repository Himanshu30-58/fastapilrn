"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  MessageSquareWarning,
  Pencil,
} from "lucide-react";
import type { AdminLobbyRow } from "@/lib/queries";
import type { DayProfitSummary } from "@/lib/profit";
import { formatRupees, formatSlotGroups } from "@/lib/profit";
import { formatDateDisplay, shiftDateString } from "@/lib/dates";
import { LobbyTypeBadge, ProfitText } from "@/components/Badges";
import {
  AdminEditEntryModal,
  type EditableEntryData,
} from "@/components/AdminEditEntryModal";

interface AdminDayViewProps {
  todayIST: string;
  date: string;
  rows: AdminLobbyRow[];
  summary: DayProfitSummary;
  pendingRemarksTotal: number;
}

export function AdminDayView({
  todayIST,
  date,
  rows,
  summary,
  pendingRemarksTotal,
}: AdminDayViewProps) {
  const router = useRouter();
  const [editingEntry, setEditingEntry] = useState<EditableEntryData | null>(
    null
  );

  function goToDate(target: string) {
    if (!target) return;
    router.push(target === todayIST ? "/admin" : `/admin?date=${target}`);
  }

  function openEdit(row: AdminLobbyRow) {
    if (!row.entry) return;
    setEditingEntry({
      id: row.entry.id,
      date: row.entry.date,
      lobbyLabel: row.label,
      typeName: row.typeName,
      status: row.entry.status,
      mode: row.entry.mode,
      composition: row.entry.composition,
      ppCost: row.entry.ppCost,
      maintenanceCost: row.entry.maintenanceCost,
      slotGroups: row.entry.slotGroups,
    });
  }

  const totalIsLoss = summary.totalShare < 0;

  return (
    <div className="space-y-5">
      {/* Date Picker Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Day view</h1>
          <p className="text-sm text-slate-500">{formatDateDisplay(date)}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToDate(shiftDateString(date, -1))}
            aria-label="Previous day"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            aria-label="Select date"
            value={date}
            onChange={(e) => goToDate(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="button"
            onClick={() => goToDate(shiftDateString(date, 1))}
            aria-label="Next day"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {date !== todayIST && (
            <button
              type="button"
              onClick={() => goToDate(todayIST)}
              className="min-h-[42px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Pending Remarks Alert */}
      {pendingRemarksTotal > 0 && (
        <Link
          href="/admin/remarks"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 transition hover:bg-amber-100/80"
        >
          <div className="flex items-center gap-2.5">
            <MessageSquareWarning className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              <strong>{pendingRemarksTotal}</strong> pending{" "}
              {pendingRemarksTotal === 1 ? "remark needs" : "remarks need"} review
            </span>
          </div>
          <span className="text-xs font-semibold text-amber-800 underline underline-offset-2">
            Open inbox
          </span>
        </Link>
      )}

      {/* Day's Total Share Summary Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          className={`col-span-2 rounded-2xl border p-4 shadow-sm sm:col-span-1 ${
            totalIsLoss
              ? "border-red-200 bg-red-50/70"
              : "border-emerald-200 bg-emerald-50/60"
          }`}
        >
          <p
            className={`text-xs font-semibold uppercase tracking-wide ${
              totalIsLoss ? "text-red-700" : "text-emerald-800"
            }`}
          >
            Day&apos;s total share
          </p>
          <p className="mt-1 text-2xl font-extrabold">
            <ProfitText amount={summary.totalShare} />
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Lobbies filled
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {summary.filledCount} / {rows.length}
          </p>
          {summary.cancelledCount > 0 && (
            <p className="mt-0.5 text-xs font-medium text-red-600">
              {summary.cancelledCount} cancelled
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Collection
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupees(summary.totalCollection, { withSymbol: true })}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total cost
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupees(summary.totalCost, { withSymbol: true })}
          </p>
        </div>
      </section>

      {/* Desktop Table */}
      <section className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Time</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Mode</th>
                <th className="px-3 py-3">Slots × Price</th>
                <th className="px-3 py-3 text-right">Collection</th>
                <th className="px-3 py-3 text-right">PP</th>
                <th className="px-3 py-3 text-right">Maint.</th>
                <th className="px-3 py-3 text-right">Profit</th>
                <th className="px-3 py-3 text-right">Your Share</th>
                <th className="px-3 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const e = row.entry;
                if (!e) {
                  return (
                    <tr key={row.lobbyId} className="text-slate-400">
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-600">
                        {row.label}
                      </td>
                      <td className="px-3 py-3">
                        <LobbyTypeBadge typeName={row.typeName} />
                      </td>
                      <td colSpan={8} className="px-3 py-3 text-xs italic">
                        Not filled — counts as ₹0
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={row.lobbyId}
                    className={
                      e.status === "CANCELLED" ? "bg-red-50/30" : "hover:bg-slate-50/70"
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{row.label}</span>
                        {e.pendingRemarksCount > 0 && (
                          <Link
                            href="/admin/remarks"
                            title="Pending remark"
                            className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
                          >
                            {e.pendingRemarksCount} rem
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <LobbyTypeBadge typeName={row.typeName} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          e.mode === "COLAB"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {e.mode === "COLAB" ? "Colab" : "Solo"}
                      </span>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {e.status === "CANCELLED" ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                          Cancelled
                        </span>
                      ) : (
                        <span className="text-slate-800">
                          {formatSlotGroups(e.slotGroups)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-800">
                      {formatRupees(e.collection)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-600">
                      {formatRupees(e.ppCost)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-600">
                      {formatRupees(e.maintenanceCost)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <ProfitText amount={e.lobbyProfit} withSymbol={false} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <ProfitText amount={e.share} withSymbol={true} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Cards */}
      <section className="space-y-2.5 md:hidden">
        {rows.map((row) => {
          const e = row.entry;
          if (!e) {
            return (
              <div
                key={row.lobbyId}
                className="flex items-center justify-between rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-600">{row.label}</span>
                  <LobbyTypeBadge typeName={row.typeName} />
                </div>
                <span className="text-xs text-slate-400">Not filled</span>
              </div>
            );
          }

          return (
            <article
              key={row.lobbyId}
              className={`rounded-2xl border bg-white p-4 shadow-sm ${
                e.status === "CANCELLED"
                  ? "border-red-200 bg-red-50/20"
                  : "border-slate-200/80"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-900">{row.label}</span>
                    <LobbyTypeBadge typeName={row.typeName} />
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        e.mode === "COLAB"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {e.mode === "COLAB" ? "Colab" : "Solo"}
                    </span>
                    {e.status === "CANCELLED" && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                        Cancelled
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-slate-600">
                    {e.status === "CANCELLED"
                      ? "No slots collected"
                      : formatSlotGroups(e.slotGroups, true)}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    Your share
                  </p>
                  <p className="text-lg leading-tight">
                    <ProfitText amount={e.share} />
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-100 pt-2.5 text-center text-xs">
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">
                    Coll.
                  </span>
                  <span className="font-semibold tabular-nums text-slate-800">
                    {formatRupees(e.collection)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">
                    PP
                  </span>
                  <span className="font-semibold tabular-nums text-slate-700">
                    {formatRupees(e.ppCost)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">
                    Maint.
                  </span>
                  <span className="font-semibold tabular-nums text-slate-700">
                    {formatRupees(e.maintenanceCost)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-400">
                    Profit
                  </span>
                  <ProfitText amount={e.lobbyProfit} withSymbol={false} />
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                {e.pendingRemarksCount > 0 ? (
                  <Link
                    href="/admin/remarks"
                    className="text-xs font-semibold text-amber-700 underline underline-offset-2"
                  >
                    {e.pendingRemarksCount} pending remark
                  </Link>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => openEdit(row)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <AdminEditEntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
