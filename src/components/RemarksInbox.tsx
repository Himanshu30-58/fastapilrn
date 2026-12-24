"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Pencil, Trash2, XCircle } from "lucide-react";
import { formatDateDMY, formatDateTimeIST } from "@/lib/dates";
import { formatLobbyFullLabel, formatLobbyTimeLabel, getLobbySuffix } from "@/lib/lobby";
import { formatSlotGroups } from "@/lib/profit";
import {
  LobbyTypeBadge,
  ProfitText,
  RemarkStatusBadge,
} from "@/components/Badges";
import {
  AdminEditEntryModal,
  type EditableEntryData,
} from "@/components/AdminEditEntryModal";
import { Modal } from "@/components/Modal";

export interface AdminRemarkItem {
  id: string;
  message: string;
  status: "PENDING" | "DONE" | "REJECTED";
  adminNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  sentBy: string;
  entry: {
    id: string;
    date: string;
    lobbyLabel: string;
    lobbyNumber: number;
    typeName: string;
    status: "RAN" | "CANCELLED";
    mode: "SOLO" | "COLAB";
    composition: "SAME" | "MIXED";
    ppCost: number;
    maintenanceCost: number;
    slotGroups: Array<{ price: number; slots: number }>;
    lobbyProfit: number;
    share: number;
  };
}

export function RemarksInbox({ remarks }: { remarks: AdminRemarkItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"PENDING" | "RESOLVED">("PENDING");
  const [editingEntry, setEditingEntry] = useState<EditableEntryData | null>(
    null
  );
  const [resolveTarget, setResolveTarget] = useState<{
    remark: AdminRemarkItem;
    action: "DONE" | "REJECTED" | "DELETE";
  } | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pendingRemarks = useMemo(
    () => remarks.filter((r) => r.status === "PENDING"),
    [remarks]
  );
  const resolvedRemarks = useMemo(
    () => remarks.filter((r) => r.status !== "PENDING"),
    [remarks]
  );

  const displayed = tab === "PENDING" ? pendingRemarks : resolvedRemarks;

  async function handleConfirmResolve(e: React.FormEvent) {
    e.preventDefault();
    if (!resolveTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res =
        resolveTarget.action === "DELETE"
          ? await fetch(`/api/admin/remarks/${resolveTarget.remark.id}`, {
              method: "DELETE",
            })
          : await fetch(`/api/admin/remarks/${resolveTarget.remark.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status: resolveTarget.action,
                adminNote: adminNote.trim() || undefined,
              }),
            });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update remark.");
        return;
      }
      setResolveTarget(null);
      setAdminNote("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="animate-fade-in-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Remarks inbox
          </h1>
          <p className="text-sm font-medium text-zinc-400">
            Review change requests, edit entries, and mark them Done or Rejected.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-white/10 bg-white/[0.04] p-1">
          <button
            type="button"
            onClick={() => setTab("PENDING")}
            className={`rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 ${
              tab === "PENDING"
                ? "bg-white/15 text-white shadow-sm ring-1 ring-white/15"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Pending ({pendingRemarks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("RESOLVED")}
            className={`rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 ${
              tab === "RESOLVED"
                ? "bg-white/15 text-white shadow-sm ring-1 ring-white/15"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Resolved ({resolvedRemarks.length})
          </button>
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="glass-card rounded-3xl border border-dashed border-white/15 px-6 py-12 text-center">
          <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
          <p className="font-bold text-zinc-300">
            {tab === "PENDING" ? "All caught up!" : "No resolved remarks yet"}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            {tab === "PENDING"
              ? "There are no pending change requests right now."
              : "Remarks you mark Done or Rejected will appear here."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayed.map((r) => (
            <article
              key={r.id}
              className={`card-lift glass-card animate-fade-in-up rounded-2xl border p-4 shadow-lg shadow-black/50 ${
                r.status === "PENDING"
                  ? "border-l-4 border-l-amber-400"
                  : r.status === "DONE"
                  ? "border-l-4 border-l-emerald-400"
                  : "border-l-4 border-l-rose-500"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <RemarkStatusBadge status={r.status} />
                  <Link
                    href={`/admin?date=${r.entry.date}`}
                    className="font-bold tabular-nums text-white hover:text-indigo-300 hover:underline"
                  >
                    {formatDateDMY(r.entry.date)} ·{" "}
                    {formatLobbyTimeLabel(r.entry.lobbyLabel, r.entry.lobbyNumber)}
                  </Link>
                  {r.entry.lobbyNumber > 1 && (
                    <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      {getLobbySuffix(r.entry.lobbyNumber)}
                    </span>
                  )}
                  <LobbyTypeBadge typeName={r.entry.typeName} />
                </div>
                <span className="text-xs tabular-nums text-zinc-500">
                  Sent {formatDateTimeIST(r.createdAt)}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-100">
                {r.message}
              </div>

              {/* Current Saved Values */}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-white/[0.06] bg-black/40 px-3.5 py-2.5 text-xs text-zinc-400">
                <span className="font-bold text-zinc-300">Current values:</span>
                <span>
                  {r.entry.status === "CANCELLED" ? (
                    <strong className="text-rose-400">Cancelled</strong>
                  ) : (
                    <strong className="tabular-nums text-white">
                      {formatSlotGroups(r.entry.slotGroups, true)}
                    </strong>
                  )}
                </span>
                <span>
                  Mode:{" "}
                  <strong className="text-white">
                    {r.entry.mode === "COLAB" ? "Colab" : "Solo"}
                  </strong>
                </span>
                <span>
                  Profit: <ProfitText amount={r.entry.lobbyProfit} />
                </span>
                <span>
                  Your share: <ProfitText amount={r.entry.share} />
                </span>
              </div>

              {r.adminNote && (
                <p className="mt-2.5 text-xs text-zinc-300">
                  <strong className="text-white">Admin note:</strong>{" "}
                  {r.adminNote}
                </p>
              )}

              {r.status === "PENDING" ? (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingEntry({
                        id: r.entry.id,
                        date: r.entry.date,
                        lobbyLabel: r.entry.lobbyLabel,
                        lobbyNumber: r.entry.lobbyNumber,
                        typeName: r.entry.typeName,
                        status: r.entry.status,
                        mode: r.entry.mode,
                        composition: r.entry.composition,
                        ppCost: r.entry.ppCost,
                        maintenanceCost: r.entry.maintenanceCost,
                        slotGroups: r.entry.slotGroups,
                        resolveRemarkId: r.id,
                        remarkMessage: r.message,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition hover:shadow-indigo-400/40"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit &amp; mark Done
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setAdminNote("");
                      setResolveTarget({ remark: r, action: "DONE" });
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Done
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setAdminNote("");
                      setResolveTarget({ remark: r, action: "REJECTED" });
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setAdminNote("");
                      setResolveTarget({ remark: r, action: "DELETE" });
                    }}
                    className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-bold text-zinc-400 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300"
                    title="Delete remark"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <p className="text-xs text-zinc-500">
                    {r.resolvedAt
                      ? `Resolved ${formatDateTimeIST(r.resolvedAt)}`
                      : "Resolved"}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setAdminNote("");
                      setResolveTarget({ remark: r, action: "DELETE" });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-bold text-zinc-400 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <AdminEditEntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSaved={() => router.refresh()}
      />

      <Modal
        open={Boolean(resolveTarget)}
        onClose={() => !busy && setResolveTarget(null)}
        title={
          resolveTarget?.action === "DELETE"
            ? "Delete remark"
            : resolveTarget?.action === "REJECTED"
            ? "Reject remark"
            : "Mark remark as Done"
        }
        subtitle={
          resolveTarget
            ? `${formatDateDMY(resolveTarget.remark.entry.date)} · ${formatLobbyFullLabel(
                resolveTarget.remark.entry.lobbyLabel,
                resolveTarget.remark.entry.typeName,
                resolveTarget.remark.entry.lobbyNumber
              )}`
            : undefined
        }
      >
        <form onSubmit={handleConfirmResolve} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
              {error}
            </div>
          )}
          {resolveTarget?.action === "DELETE" ? (
            <p className="text-sm text-zinc-300">
              Permanently delete this remark? The lobby entry itself will remain
              untouched.
            </p>
          ) : (
            <div>
              <label
                htmlFor="resolve-note"
                className="mb-1.5 block text-sm font-semibold text-zinc-300"
              >
                Optional note for user
              </label>
              <textarea
                id="resolve-note"
                rows={3}
                maxLength={500}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder={
                  resolveTarget?.action === "REJECTED"
                    ? "e.g. Checked the payment screenshot — 18 × 45 is correct."
                    : "e.g. No change needed."
                }
                className="dark-input w-full rounded-2xl border px-3.5 py-2.5 text-sm"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => setResolveTarget(null)}
              className="min-h-[44px] rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-bold text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold text-white disabled:opacity-60 ${
                resolveTarget?.action === "REJECTED" ||
                resolveTarget?.action === "DELETE"
                  ? "bg-rose-600 hover:bg-rose-500"
                  : "bg-emerald-600 hover:bg-emerald-500"
              }`}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {resolveTarget?.action === "DELETE"
                  ? "Confirm Delete"
                  : resolveTarget?.action === "REJECTED"
                  ? "Confirm Reject"
                  : "Confirm Done"}
              </span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
