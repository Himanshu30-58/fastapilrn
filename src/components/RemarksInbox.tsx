"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Pencil,
  XCircle,
} from "lucide-react";
import { formatDateDMY, formatDateTimeIST } from "@/lib/dates";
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
    action: "DONE" | "REJECTED";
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
      const res = await fetch(`/api/admin/remarks/${resolveTarget.remark.id}`, {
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
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Remarks inbox
          </h1>
          <p className="text-sm font-medium text-slate-500">
            Review change requests, edit entries, and mark them Done or Rejected.
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-slate-100/90 p-1">
          <button
            type="button"
            onClick={() => setTab("PENDING")}
            className={`rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 ${
              tab === "PENDING"
                ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/70"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Pending ({pendingRemarks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("RESOLVED")}
            className={`rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 ${
              tab === "RESOLVED"
                ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/70"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Resolved ({resolvedRemarks.length})
          </button>
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p className="font-semibold text-slate-700">
            {tab === "PENDING" ? "All caught up!" : "No resolved remarks yet"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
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
              className={`card-lift animate-fade-in-up rounded-2xl border bg-white p-4 shadow-sm ${
                r.status === "PENDING"
                  ? "border-amber-200/90 border-l-4 border-l-amber-500"
                  : r.status === "DONE"
                  ? "border-slate-200/80 border-l-4 border-l-emerald-500"
                  : "border-slate-200/80 border-l-4 border-l-red-400"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <RemarkStatusBadge status={r.status} />
                  <Link
                    href={`/admin?date=${r.entry.date}`}
                    className="font-bold tabular-nums text-slate-900 hover:text-indigo-700 hover:underline"
                  >
                    {formatDateDMY(r.entry.date)} · {r.entry.lobbyLabel}
                  </Link>
                  <LobbyTypeBadge typeName={r.entry.typeName} />
                </div>
                <span className="text-xs tabular-nums text-slate-400">
                  Sent {formatDateTimeIST(r.createdAt)}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3.5 py-2.5 text-sm text-slate-800">
                {r.message}
              </div>

              {/* Current Saved Values */}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">
                  Current values:
                </span>
                <span>
                  {r.entry.status === "CANCELLED" ? (
                    <strong className="text-red-600">Cancelled</strong>
                  ) : (
                    <strong className="tabular-nums text-slate-800">
                      {formatSlotGroups(r.entry.slotGroups, true)}
                    </strong>
                  )}
                </span>
                <span>
                  Mode:{" "}
                  <strong className="text-slate-800">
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
                <p className="mt-2.5 text-xs text-slate-600">
                  <strong className="text-slate-700">Admin note:</strong>{" "}
                  {r.adminNote}
                </p>
              )}

              {r.status === "PENDING" ? (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingEntry({
                        id: r.entry.id,
                        date: r.entry.date,
                        lobbyLabel: r.entry.lobbyLabel,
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              ) : (
                r.resolvedAt && (
                  <p className="mt-2.5 text-xs text-slate-400">
                    Resolved {formatDateTimeIST(r.resolvedAt)}
                  </p>
                )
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
          resolveTarget?.action === "REJECTED"
            ? "Reject remark"
            : "Mark remark as Done"
        }
        subtitle={
          resolveTarget
            ? `${formatDateDMY(resolveTarget.remark.entry.date)} · ${resolveTarget.remark.entry.lobbyLabel} (${resolveTarget.remark.entry.typeName})`
            : undefined
        }
      >
        <form onSubmit={handleConfirmResolve} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <div>
            <label
              htmlFor="resolve-note"
              className="mb-1.5 block text-sm font-medium text-slate-700"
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
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => setResolveTarget(null)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                resolveTarget?.action === "REJECTED"
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {resolveTarget?.action === "REJECTED"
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
