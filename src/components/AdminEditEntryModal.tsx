"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Loader2, Plus, Trash2 } from "lucide-react";
import { calculateEntryProfit, formatRupees } from "@/lib/profit";
import { formatDateDMY } from "@/lib/dates";
import { MAX_SLOTS_PER_LOBBY } from "@/lib/validation";
import { Modal } from "@/components/Modal";
import { ProfitText } from "@/components/Badges";

export interface EditableEntryData {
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
  resolveRemarkId?: string;
  remarkMessage?: string;
}

interface AdminEditEntryModalProps {
  entry: EditableEntryData | null;
  onClose: () => void;
  onSaved: () => void;
}

interface EditRow {
  id: number;
  price: string;
  slots: string;
}

function parsePositiveInt(val: string): number | null {
  if (!/^\d+$/.test(val.trim())) return null;
  const n = Number.parseInt(val.trim(), 10);
  return n >= 1 ? n : null;
}

export function AdminEditEntryModal({
  entry,
  onClose,
  onSaved,
}: AdminEditEntryModalProps) {
  const nextRowId = useRef(10);
  const [status, setStatus] = useState<"RAN" | "CANCELLED">("RAN");
  const [mode, setMode] = useState<"SOLO" | "COLAB">("SOLO");
  const [composition, setComposition] = useState<"SAME" | "MIXED">("SAME");
  const [rows, setRows] = useState<EditRow[]>([]);
  const [adminNote, setAdminNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setStatus(entry.status);
    setMode(entry.mode);
    setComposition(entry.composition);
    if (entry.slotGroups.length > 0) {
      setRows(
        entry.slotGroups.map((sg, i) => ({
          id: i + 1,
          price: String(sg.price),
          slots: String(sg.slots),
        }))
      );
    } else {
      setRows([{ id: 1, price: "45", slots: "18" }]);
    }
    setAdminNote("");
    setError(null);
  }, [entry]);

  const preview = useMemo(() => {
    if (!entry) return null;
    const validGroups =
      status === "RAN"
        ? rows
            .map((r) => {
              const p = parsePositiveInt(r.price);
              const s = parsePositiveInt(r.slots);
              return p !== null && s !== null ? { price: p, slots: s } : null;
            })
            .filter((g): g is { price: number; slots: number } => g !== null)
        : [];
    return calculateEntryProfit({
      status,
      mode,
      ppCost: entry.ppCost,
      maintenanceCost: entry.maintenanceCost,
      slotGroups: validGroups,
    });
  }, [entry, status, mode, rows]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return;
    setError(null);

    let slotGroups: Array<{ price: number; slots: number }> = [];
    let finalComposition: "SAME" | "MIXED" = "SAME";

    if (status === "RAN") {
      finalComposition = composition;
      const activeRows = composition === "SAME" ? rows.slice(0, 1) : rows;
      for (let i = 0; i < activeRows.length; i += 1) {
        const price = parsePositiveInt(activeRows[i].price);
        const slots = parsePositiveInt(activeRows[i].slots);
        if (price === null) {
          setError(`Row ${i + 1}: Price must be a whole number of 1 or more.`);
          return;
        }
        if (slots === null || slots > MAX_SLOTS_PER_LOBBY) {
          setError(`Row ${i + 1}: Slots must be between 1 and ${MAX_SLOTS_PER_LOBBY}.`);
          return;
        }
        slotGroups.push({ price, slots });
      }
      const total = slotGroups.reduce((s, g) => s + g.slots, 0);
      if (total > MAX_SLOTS_PER_LOBBY) {
        setError(`Total slots cannot exceed ${MAX_SLOTS_PER_LOBBY} (got ${total}).`);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/entries/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          mode,
          composition: finalComposition,
          slotGroups,
          adminNote: adminNote.trim() || undefined,
          resolveRemarkId: entry.resolveRemarkId,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update entry.");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(entry)}
      onClose={() => !saving && onClose()}
      title={entry?.resolveRemarkId ? "Edit entry & mark Done" : "Edit lobby entry"}
      subtitle={
        entry
          ? `${formatDateDMY(entry.date)} · ${entry.lobbyLabel} (${entry.typeName})`
          : undefined
      }
      maxWidthClass="max-w-lg"
    >
      {entry && (
        <form onSubmit={handleSave} className="space-y-4">
          {entry.remarkMessage && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                User remark
              </p>
              <p className="mt-0.5">{entry.remarkMessage}</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-600">
                Status
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatus("RAN")}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold ${
                    status === "RAN"
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  Ran
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("CANCELLED")}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold ${
                    status === "CANCELLED"
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  Cancelled
                </button>
              </div>
            </div>

            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-600">
                Mode
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMode("SOLO")}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold ${
                    mode === "SOLO"
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  Solo
                </button>
                <button
                  type="button"
                  onClick={() => setMode("COLAB")}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold ${
                    mode === "COLAB"
                      ? "border-amber-500 bg-amber-500 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  Colab
                </button>
              </div>
            </div>
          </div>

          {status === "RAN" && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Composition
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setComposition("SAME");
                      setRows((prev) => [prev[0] ?? { id: 1, price: "45", slots: "18" }]);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      composition === "SAME"
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    Same
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposition("MIXED")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      composition === "MIXED"
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    Mixed
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {(composition === "SAME" ? rows.slice(0, 1) : rows).map((row) => (
                  <div key={row.id} className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="mb-1 block text-xs text-slate-500">
                        Price (Rs)
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        required
                        value={row.price}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, price: e.target.value } : r
                            )
                          )
                        }
                        className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-center font-semibold tabular-nums"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="mb-1 block text-xs text-slate-500">
                        Slots
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_SLOTS_PER_LOBBY}
                        step={1}
                        required
                        value={row.slots}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, slots: e.target.value } : r
                            )
                          )
                        }
                        className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-center font-semibold tabular-nums"
                      />
                    </div>
                    {composition === "MIXED" && rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.filter((r) => r.id !== row.id))
                        }
                        className="flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600"
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {composition === "MIXED" && (
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      {
                        id: nextRowId.current++,
                        price: prev[0]?.price ?? "45",
                        slots: "",
                      },
                    ])
                  }
                  className="flex min-h-[38px] w-full items-center justify-center gap-1 rounded-lg border border-dashed border-indigo-300 bg-white text-xs font-semibold text-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add more
                </button>
              )}
            </div>
          )}

          {/* Live profit preview using saved snapshotted PP and maintenance */}
          {preview && (
            <div
              className={`rounded-2xl border px-3.5 py-3 text-xs transition-colors ${
                preview.share < 0
                  ? "border-red-200 bg-red-50/70"
                  : "border-emerald-200 bg-emerald-50/60"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                <span>
                  Saved costs: PP {formatRupees(entry.ppCost, { withSymbol: true })} + Maint{" "}
                  {formatRupees(entry.maintenanceCost, { withSymbol: true })} ={" "}
                  <strong className="tabular-nums">
                    {formatRupees(preview.totalCost, { withSymbol: true })}
                  </strong>
                </span>
                <span>
                  Collection:{" "}
                  <strong className="tabular-nums">
                    {formatRupees(preview.collection, { withSymbol: true })}
                  </strong>
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between border-t border-slate-200 pt-1.5 text-sm">
                <span className="text-slate-600">
                  Profit: <ProfitText amount={preview.lobbyProfit} />
                </span>
                <span className="font-medium text-slate-800">
                  Your share: <ProfitText amount={preview.share} />
                </span>
              </div>
            </div>
          )}

          {entry.resolveRemarkId && (
            <div>
              <label
                htmlFor="admin-note-edit"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                Optional reply note to user
              </label>
              <input
                id="admin-note-edit"
                type="text"
                maxLength={500}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="e.g. Updated to 10 × 45 and 8 × 40."
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {saving
                  ? "Saving…"
                  : entry.resolveRemarkId
                  ? "Save & Mark Done"
                  : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
