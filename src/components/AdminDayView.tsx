"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquareWarning,
  Pencil,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { AdminEntryItem, AdminLobbyRow } from "@/lib/queries";
import type { DayProfitSummary } from "@/lib/profit";
import { formatRupees, formatSlotGroups } from "@/lib/profit";
import { formatDateDisplay, formatDateDMY, shiftDateString } from "@/lib/dates";
import {
  formatLobbyFullLabel,
  formatLobbyTimeLabel,
  getLobbySuffix,
  getNextLobbyNumber,
} from "@/lib/lobby";
import { DEFAULT_SLOTS_PREFILL } from "@/lib/validation";
import { LobbyTypeBadge, ProfitText } from "@/components/Badges";
import { DatePickerDMY } from "@/components/DatePickerDMY";
import { Modal } from "@/components/Modal";
import {
  AdminEditEntryModal,
  type EditableEntryData,
} from "@/components/AdminEditEntryModal";

interface AdminDayViewProps {
  todayIST: string;
  date: string;
  rows: AdminLobbyRow[];
  summary: DayProfitSummary;
  uniqueFilledCount: number;
  extraEntriesCount: number;
  pendingRemarksTotal: number;
}

export function AdminDayView({
  todayIST,
  date,
  rows,
  summary,
  uniqueFilledCount,
  extraEntriesCount,
  pendingRemarksTotal,
}: AdminDayViewProps) {
  const router = useRouter();
  const [editingEntry, setEditingEntry] = useState<EditableEntryData | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<{
    row: AdminLobbyRow;
    entry: AdminEntryItem;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/entries/${deleteTarget.entry.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setDeleteError(data.error || "Could not delete record.");
        return;
      }
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting record.");
    } finally {
      setDeleting(false);
    }
  }

  function goToDate(target: string) {
    if (!target) return;
    router.push(target === todayIST ? "/admin" : `/admin?date=${target}`);
  }

  function openEdit(row: AdminLobbyRow, entry: AdminEntryItem) {
    setEditingEntry({
      id: entry.id,
      date: entry.date,
      lobbyLabel: row.label,
      lobbyNumber: entry.lobbyNumber,
      typeName: row.typeName,
      status: entry.status,
      mode: entry.mode,
      composition: entry.composition,
      ppCost: entry.ppCost,
      maintenanceCost: entry.maintenanceCost,
      slotGroups: entry.slotGroups,
    });
  }

  function openFill(row: AdminLobbyRow) {
    const nextNumber = getNextLobbyNumber(row.entries.map((e) => e.lobbyNumber));
    setEditingEntry({
      lobbyId: row.lobbyId,
      date,
      lobbyLabel: row.label,
      lobbyNumber: nextNumber,
      typeName: row.typeName,
      status: "RAN",
      mode: "SOLO",
      composition: "SAME",
      ppCost: row.defaultPpCost,
      maintenanceCost: row.defaultMaintenanceCost,
      slotGroups: [{ price: row.defaultPrice, slots: DEFAULT_SLOTS_PREFILL }],
    });
  }

  const totalIsLoss = summary.totalShare < 0;
  const fillPct = rows.length
    ? Math.round((uniqueFilledCount / rows.length) * 100)
    : 0;
  const costRatio =
    summary.totalCollection > 0
      ? Math.min(
          100,
          Math.round((summary.totalCost / summary.totalCollection) * 100)
        )
      : summary.totalCost > 0
      ? 100
      : 0;

  return (
    <div className="space-y-5">
      {/* Date Picker Bar */}
      <div className="animate-fade-in-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Day view
          </h1>
          <p className="text-sm font-medium text-zinc-400">
            {formatDateDisplay(date)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToDate(shiftDateString(date, -1))}
            aria-label="Previous day"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white/15 bg-zinc-900/90 text-zinc-300 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-white active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <DatePickerDMY
            value={date}
            today={todayIST}
            onChange={goToDate}
            compact
            ariaLabel="Select admin day view date (DD/MM/YY)"
            className="w-[186px]"
          />

          <button
            type="button"
            onClick={() => goToDate(shiftDateString(date, 1))}
            aria-label="Next day"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white/15 bg-zinc-900/90 text-zinc-300 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-white active:scale-95"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {date !== todayIST && (
            <button
              type="button"
              onClick={() => goToDate(todayIST)}
              className="min-h-[42px] rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-3.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition hover:shadow-indigo-400/40 active:scale-95"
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
          className="animate-fade-in-up card-lift flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-sm text-amber-100 backdrop-blur"
        >
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-black shadow-sm">
              <MessageSquareWarning className="h-4 w-4" />
            </span>
            <span>
              <strong>{pendingRemarksTotal}</strong> pending{" "}
              {pendingRemarksTotal === 1 ? "remark needs" : "remarks need"} review
            </span>
          </div>
          <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-200">
            Open inbox →
          </span>
        </Link>
      )}

      {/* Living Summary Hero Grid */}
      <section
        className="animate-fade-in-up grid grid-cols-2 gap-3 sm:grid-cols-4"
        style={{ animationDelay: "50ms" }}
      >
        <div
          className={`animate-shimmer col-span-2 rounded-3xl border p-5 text-white shadow-xl sm:col-span-1 ${
            totalIsLoss
              ? "animate-gradient border-rose-500/40 bg-gradient-to-br from-rose-600 via-red-700 to-rose-900 shadow-rose-950/60"
              : summary.totalShare > 0
              ? "animate-gradient border-emerald-400/35 bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 shadow-emerald-950/60"
              : "border-white/15 bg-gradient-to-br from-zinc-900 via-zinc-900 to-black shadow-black/70"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
              Day&apos;s total share
            </p>
            {totalIsLoss ? (
              <TrendingDown className="h-4 w-4 text-rose-200" />
            ) : (
              <TrendingUp className="h-4 w-4 text-emerald-200" />
            )}
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums tracking-tight">
            {formatRupees(summary.totalShare, { withSymbol: true })}
          </p>
          <p className="mt-1 text-xs font-medium text-white/70">
            {formatDateDMY(date)}
          </p>
        </div>

        <div className="glass-card card-lift rounded-3xl border p-4 shadow-lg shadow-black/50">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Lobbies filled
          </p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-white">
            {uniqueFilledCount}{" "}
            <span className="text-base font-semibold text-zinc-500">
              / {rows.length}
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              style={{ width: `${fillPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
            />
          </div>
          {(extraEntriesCount > 0 || summary.cancelledCount > 0) && (
            <p className="mt-1.5 flex flex-wrap gap-x-2 text-xs font-semibold">
              {extraEntriesCount > 0 && (
                <span className="text-amber-300">+{extraEntriesCount} extra</span>
              )}
              {summary.cancelledCount > 0 && (
                <span className="text-rose-400">
                  {summary.cancelledCount} cancelled
                </span>
              )}
            </p>
          )}
        </div>

        <div className="glass-card card-lift rounded-3xl border p-4 shadow-lg shadow-black/50">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Collection
            </p>
            <Wallet className="h-3.5 w-3.5 text-indigo-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-white">
            {formatRupees(summary.totalCollection, { withSymbol: true })}
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-zinc-500">
            Total gross collected
          </p>
        </div>

        <div className="glass-card card-lift rounded-3xl border p-4 shadow-lg shadow-black/50">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Total cost
          </p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-white">
            {formatRupees(summary.totalCost, { withSymbol: true })}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              style={{ width: `${costRatio}%` }}
              className={`h-full rounded-full transition-all duration-500 ${
                costRatio > 95 ? "bg-rose-500" : "bg-amber-400"
              }`}
            />
          </div>
          <p className="mt-1 text-[11px] font-medium tabular-nums text-zinc-500">
            {costRatio}% of collection
          </p>
        </div>
      </section>

      {/* Desktop Table */}
      <section
        className="glass-card animate-fade-in-up hidden overflow-hidden rounded-3xl border shadow-xl shadow-black/50 md:block"
        style={{ animationDelay: "100ms" }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <th className="px-4 py-3.5">Time</th>
                <th className="px-3 py-3.5">Type</th>
                <th className="px-3 py-3.5">Mode</th>
                <th className="px-3 py-3.5">Slots × Price</th>
                <th className="px-3 py-3.5 text-right">Collection</th>
                <th className="px-3 py-3.5 text-right">PP</th>
                <th className="px-3 py-3.5 text-right">Maint.</th>
                <th className="px-3 py-3.5 text-right">Profit</th>
                <th className="px-3 py-3.5 text-right">Your Share</th>
                <th className="px-3 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.flatMap((row) => {
                if (row.entries.length === 0) {
                  return [
                    <tr key={row.lobbyId} className="text-zinc-500 hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-zinc-400">
                        {row.label}
                      </td>
                      <td className="px-3 py-3.5">
                        <LobbyTypeBadge typeName={row.typeName} />
                      </td>
                      <td colSpan={7} className="px-3 py-3.5 text-xs italic">
                        Not filled — counts as ₹0
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openFill(row)}
                          className="inline-flex items-center gap-1 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500 hover:text-white active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Fill
                        </button>
                      </td>
                    </tr>,
                  ];
                }

                const nextNum = getNextLobbyNumber(
                  row.entries.map((item) => item.lobbyNumber)
                );

                return row.entries.map((e, entryIdx) => {
                  const fullLabel = formatLobbyFullLabel(
                    row.label,
                    row.typeName,
                    e.lobbyNumber
                  );
                  const isLastForLobby = entryIdx === row.entries.length - 1;
                  return (
                    <tr
                      key={e.id}
                      className={`transition-colors ${
                        e.status === "CANCELLED"
                          ? "bg-rose-500/[0.06] hover:bg-rose-500/[0.11]"
                          : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-bold text-white">
                        <div className="flex items-center gap-1.5">
                          <span>{formatLobbyTimeLabel(row.label, e.lobbyNumber)}</span>
                          {e.lobbyNumber > 1 && (
                            <span className="inline-flex items-center rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              {getLobbySuffix(e.lobbyNumber)}
                            </span>
                          )}
                          {e.pendingRemarksCount > 0 && (
                            <Link
                              href="/admin/remarks"
                              title="Pending remark"
                              className="inline-flex items-center rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-400/35"
                            >
                              {e.pendingRemarksCount} rem
                            </Link>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <LobbyTypeBadge typeName={row.typeName} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            e.mode === "COLAB"
                              ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30"
                              : "bg-white/10 text-zinc-300"
                          }`}
                        >
                          {e.mode === "COLAB" ? "Colab" : "Solo"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 tabular-nums">
                        {e.status === "CANCELLED" ? (
                          <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-bold text-rose-300 ring-1 ring-rose-500/30">
                            Cancelled (0)
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-zinc-200">
                              {formatSlotGroups(e.slotGroups)}
                            </span>
                            <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-bold text-zinc-400">
                              {e.totalSlots} {e.totalSlots === 1 ? "slot" : "slots"}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-medium tabular-nums text-zinc-200">
                        {formatRupees(e.collection)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right tabular-nums text-zinc-400">
                        {formatRupees(e.ppCost)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right tabular-nums text-zinc-400">
                        {formatRupees(e.maintenanceCost)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right">
                        <ProfitText amount={e.lobbyProfit} withSymbol={false} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right">
                        <ProfitText amount={e.share} withSymbol={true} />
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isLastForLobby && (
                            <button
                              type="button"
                              onClick={() => openFill(row)}
                              title={`Add ${getLobbySuffix(nextNum)} for ${row.label}`}
                              className="inline-flex items-center gap-0.5 rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-2 py-1.5 text-[11px] font-bold text-indigo-300 transition hover:bg-indigo-500 hover:text-white active:scale-95"
                            >
                              <Plus className="h-3 w-3" />
                              {getLobbySuffix(nextNum)}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(row, e)}
                            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-indigo-200 active:scale-95"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget({ row, entry: e });
                            }}
                            aria-label={`Delete ${fullLabel}`}
                            title="Delete record"
                            className="inline-flex items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/25 active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Cards */}
      <section className="space-y-2.5 md:hidden">
        {rows.flatMap((row, idx) => {
          if (row.entries.length === 0) {
            return [
              <div
                key={row.lobbyId}
                className="flex items-center justify-between rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-3.5 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-400">{row.label}</span>
                  <LobbyTypeBadge typeName={row.typeName} />
                </div>
                <button
                  type="button"
                  onClick={() => openFill(row)}
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500 hover:text-white active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Fill
                </button>
              </div>,
            ];
          }

          const nextNum = getNextLobbyNumber(
            row.entries.map((item) => item.lobbyNumber)
          );

          return row.entries.map((e, entryIdx) => {
            const fullLabel = formatLobbyFullLabel(
              row.label,
              row.typeName,
              e.lobbyNumber
            );
            const isLastForLobby = entryIdx === row.entries.length - 1;
            return (
              <article
                key={e.id}
                style={{ animationDelay: `${(idx + entryIdx) * 30}ms` }}
                className={`card-lift glass-card animate-fade-in-up rounded-2xl border p-4 shadow-lg shadow-black/40 ${
                  e.status === "CANCELLED"
                    ? "border-l-4 border-l-rose-500"
                    : e.share < 0
                    ? "border-l-4 border-l-rose-400"
                    : "border-l-4 border-l-emerald-400"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-white">
                        {formatLobbyTimeLabel(row.label, e.lobbyNumber)}
                      </span>
                      <LobbyTypeBadge typeName={row.typeName} />
                      {e.lobbyNumber > 1 && (
                        <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {getLobbySuffix(e.lobbyNumber)}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          e.mode === "COLAB"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-white/10 text-zinc-300"
                        }`}
                      >
                        {e.mode === "COLAB" ? "Colab" : "Solo"}
                      </span>
                      {e.status === "CANCELLED" && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                          Cancelled
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-medium tabular-nums text-zinc-400">
                      {e.status === "CANCELLED"
                        ? "No slots collected (0 slots)"
                        : `${formatSlotGroups(e.slotGroups, true)} · ${e.totalSlots} ${
                            e.totalSlots === 1 ? "slot" : "slots"
                          }`}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      Your share
                    </p>
                    <p className="text-lg leading-tight">
                      <ProfitText amount={e.share} />
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl border border-white/[0.06] bg-black/40 px-2 py-2 text-center text-xs">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-zinc-500">
                      Coll.
                    </span>
                    <span className="font-bold tabular-nums text-zinc-200">
                      {formatRupees(e.collection)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-zinc-500">
                      PP
                    </span>
                    <span className="font-bold tabular-nums text-zinc-300">
                      {formatRupees(e.ppCost)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-zinc-500">
                      Maint.
                    </span>
                    <span className="font-bold tabular-nums text-zinc-300">
                      {formatRupees(e.maintenanceCost)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-zinc-500">
                      Profit
                    </span>
                    <ProfitText amount={e.lobbyProfit} withSymbol={false} />
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between pt-1">
                  {e.pendingRemarksCount > 0 ? (
                    <Link
                      href="/admin/remarks"
                      className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/35"
                    >
                      {e.pendingRemarksCount} pending remark
                    </Link>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-1.5">
                    {isLastForLobby && (
                      <button
                        type="button"
                        onClick={() => openFill(row)}
                        className="inline-flex items-center gap-0.5 rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-bold text-indigo-300 active:scale-95"
                      >
                        <Plus className="h-3 w-3" />
                        {getLobbySuffix(nextNum)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(row, e)}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-bold text-zinc-200 active:scale-95"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget({ row, entry: e });
                      }}
                      aria-label={`Delete ${fullLabel}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-bold text-rose-300 active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          });
        })}
      </section>

      <AdminEditEntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSaved={() => router.refresh()}
      />

      {/* Delete Entire Record Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete lobby record"
        subtitle={
          deleteTarget
            ? `${formatDateDMY(date)} · ${formatLobbyFullLabel(
                deleteTarget.row.label,
                deleteTarget.row.typeName,
                deleteTarget.entry.lobbyNumber
              )}`
            : undefined
        }
      >
        {deleteTarget && (
          <div className="space-y-4">
            {deleteError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{deleteError}</span>
              </div>
            )}

            <p className="text-sm text-zinc-300">
              This will permanently delete this entry, all of its slot rows, and
              any attached remarks. The day&apos;s profit will recalculate
              immediately.
            </p>

            <dl className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] text-xs">
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-zinc-400">Status / Mode</dt>
                <dd className="font-bold text-white">
                  {deleteTarget.entry.status === "CANCELLED"
                    ? "Cancelled"
                    : "Ran"}{" "}
                  · {deleteTarget.entry.mode === "COLAB" ? "Colab" : "Solo"}
                </dd>
              </div>
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-zinc-400">Slots × Price</dt>
                <dd className="font-bold tabular-nums text-white">
                  {deleteTarget.entry.status === "CANCELLED"
                    ? "—"
                    : formatSlotGroups(deleteTarget.entry.slotGroups, true)}
                </dd>
              </div>
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-zinc-400">Your share</dt>
                <dd>
                  <ProfitText amount={deleteTarget.entry.share} />
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{deleting ? "Deleting…" : "Delete Record"}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
