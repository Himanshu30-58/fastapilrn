"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Eraser, Loader2, Plus, Trash2 } from "lucide-react";
import { calculateEntryProfit, formatRupees } from "@/lib/profit";
import { formatDateDMY } from "@/lib/dates";
import { formatLobbyFullLabel } from "@/lib/lobby";
import { MAX_SLOTS_PER_LOBBY } from "@/lib/validation";
import { Modal } from "@/components/Modal";
import { ProfitText } from "@/components/Badges";

export interface EditableEntryData {
  /** Defined when editing an existing entry; omitted when filling a new/extra lobby. */
  id?: string;
  lobbyId?: string;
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

function parseIntMin(val: string, min: number): number | null {
  if (!/^\d+$/.test(val.trim())) return null;
  const n = Number.parseInt(val.trim(), 10);
  return n >= min ? n : null;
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
  const [ppCostText, setPpCostText] = useState("");
  const [maintenanceCostText, setMaintenanceCostText] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isCreateMode = Boolean(entry && !entry.id);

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
    setPpCostText(String(entry.ppCost));
    setMaintenanceCostText(String(entry.maintenanceCost));
    setAdminNote("");
    setError(null);
    setConfirmDelete(false);
    setDeleting(false);
  }, [entry]);

  const preview = useMemo(() => {
    if (!entry) return null;
    const validGroups =
      status === "RAN"
        ? rows
            .map((r) => {
              const p = parseIntMin(r.price, 1);
              const s = parseIntMin(r.slots, 1);
              return p !== null && s !== null ? { price: p, slots: s } : null;
            })
            .filter((g): g is { price: number; slots: number } => g !== null)
        : [];
    const ppCost = parseIntMin(ppCostText, 0) ?? entry.ppCost;
    const maintenanceCost =
      parseIntMin(maintenanceCostText, 0) ?? entry.maintenanceCost;
    return calculateEntryProfit({
      status,
      mode,
      ppCost,
      maintenanceCost,
      slotGroups: validGroups,
    });
  }, [entry, status, mode, rows, ppCostText, maintenanceCostText]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return;
    setError(null);

    const parsedPpCost = parseIntMin(ppCostText, 0);
    if (parsedPpCost === null) {
      setError("PP cost must be a whole number of 0 or more.");
      return;
    }

    const parsedMaintenanceCost = parseIntMin(maintenanceCostText, 0);
    if (parsedMaintenanceCost === null) {
      setError("Maintenance cost must be a whole number of 0 or more.");
      return;
    }

    const slotGroups: Array<{ price: number; slots: number }> = [];
    let finalComposition: "SAME" | "MIXED" = "SAME";

    if (status === "RAN") {
      const activeRows = composition === "SAME" ? rows.slice(0, 1) : rows;
      for (let i = 0; i < activeRows.length; i += 1) {
        const price = parseIntMin(activeRows[i].price, 1);
        const slots = parseIntMin(activeRows[i].slots, 1);
        if (price === null) {
          setError(`Row ${i + 1}: Price must be a whole number of 1 or more.`);
          return;
        }
        if (slots === null || slots > MAX_SLOTS_PER_LOBBY) {
          setError(
            `Row ${i + 1}: Slots must be between 1 and ${MAX_SLOTS_PER_LOBBY}.`
          );
          return;
        }
        slotGroups.push({ price, slots });
      }
      const total = slotGroups.reduce((s, g) => s + g.slots, 0);
      if (total > MAX_SLOTS_PER_LOBBY) {
        setError(
          `Total slots cannot exceed ${MAX_SLOTS_PER_LOBBY} (got ${total}).`
        );
        return;
      }
      finalComposition = slotGroups.length <= 1 ? "SAME" : "MIXED";
    }

    setSaving(true);
    try {
      const res = isCreateMode
        ? await fetch("/api/admin/entries", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              date: entry.date,
              lobbyId: entry.lobbyId,
              status,
              mode,
              composition: finalComposition,
              slotGroups,
              ppCost: parsedPpCost,
              maintenanceCost: parsedMaintenanceCost,
            }),
          })
        : await fetch(`/api/admin/entries/${entry.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              status,
              mode,
              composition: finalComposition,
              slotGroups,
              ppCost: parsedPpCost,
              maintenanceCost: parsedMaintenanceCost,
              adminNote: adminNote.trim() || undefined,
              resolveRemarkId: entry.resolveRemarkId,
            }),
          });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(
          data.error ||
            (isCreateMode ? "Could not save entry." : "Could not update entry.")
        );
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

  async function handleDeleteRecord() {
    if (!entry?.id) return;
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/entries/${entry.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not delete entry.");
        setConfirmDelete(false);
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while deleting.");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  const busy = saving || deleting;
  const modalTitle = isCreateMode
    ? entry && entry.lobbyNumber > 1
      ? `Fill extra lobby (-L${entry.lobbyNumber})`
      : "Fill lobby entry"
    : entry?.resolveRemarkId
    ? "Edit entry & mark Done"
    : "Edit lobby entry";

  return (
    <Modal
      open={Boolean(entry)}
      onClose={() => !busy && onClose()}
      title={modalTitle}
      subtitle={
        entry
          ? `${formatDateDMY(entry.date)} · ${formatLobbyFullLabel(
              entry.lobbyLabel,
              entry.typeName,
              entry.lobbyNumber
            )}`
          : undefined
      }
      maxWidthClass="max-w-lg"
    >
      {entry && (
        <form onSubmit={handleSave} className="space-y-4">
          {entry.remarkMessage && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-sm text-amber-100">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-300">
                User remark
              </p>
              <p className="mt-0.5">{entry.remarkMessage}</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-400">
                Status
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setStatus("RAN")}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition ${
                    status === "RAN"
                      ? "bg-indigo-500 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Ran
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("CANCELLED")}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition ${
                    status === "CANCELLED"
                      ? "bg-rose-600 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Cancelled
                </button>
              </div>
            </div>

            <div>
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-400">
                Mode
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setMode("SOLO")}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition ${
                    mode === "SOLO"
                      ? "bg-indigo-500 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Solo
                </button>
                <button
                  type="button"
                  onClick={() => setMode("COLAB")}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition ${
                    mode === "COLAB"
                      ? "bg-amber-500 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Colab
                </button>
              </div>
            </div>
          </div>

          {status === "RAN" && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-zinc-400">
                  Slot prices &amp; counts
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setComposition("SAME");
                      setRows((prev) => [
                        prev[0] ?? { id: 1, price: "45", slots: "18" },
                      ]);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      composition === "SAME"
                        ? "bg-indigo-500 text-white"
                        : "border border-white/10 bg-white/[0.06] text-zinc-300"
                    }`}
                  >
                    Same
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposition("MIXED")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      composition === "MIXED"
                        ? "bg-indigo-500 text-white"
                        : "border border-white/10 bg-white/[0.06] text-zinc-300"
                    }`}
                  >
                    Mixed
                  </button>
                  <button
                    type="button"
                    title="Clear all slot details and mark Cancelled"
                    onClick={() => setStatus("CANCELLED")}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <Eraser className="h-3 w-3" />
                    Clear slots
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {(composition === "SAME" ? rows.slice(0, 1) : rows).map(
                  (row, idx) => (
                    <div key={row.id} className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="mb-1 block text-xs text-zinc-400">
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
                                r.id === row.id
                                  ? { ...r, price: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-center font-bold tabular-nums"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="mb-1 block text-xs text-zinc-400">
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
                                r.id === row.id
                                  ? { ...r, slots: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-center font-bold tabular-nums"
                        />
                      </div>
                      {composition === "MIXED" && rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => {
                              const next = prev.filter((r) => r.id !== row.id);
                              if (next.length === 1) setComposition("SAME");
                              return next;
                            })
                          }
                          className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-300 transition hover:bg-rose-500/25"
                          aria-label={`Delete slot row ${idx + 1}`}
                          title="Delete this slot row"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )
                )}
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
                  className="flex min-h-[38px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-indigo-400/40 bg-indigo-500/10 text-xs font-bold text-indigo-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add more
                </button>
              )}
            </div>
          )}

          {/* Editable PP & Maintenance Costs for this entry */}
          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <span className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Lobby costs (this record only)
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="entry-pp-cost"
                  className="mb-1 block text-xs text-zinc-400"
                >
                  PP cost (Rs)
                </label>
                <input
                  id="entry-pp-cost"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  required
                  value={ppCostText}
                  onChange={(e) => setPpCostText(e.target.value)}
                  className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-center font-bold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="entry-maint-cost"
                  className="mb-1 block text-xs text-zinc-400"
                >
                  Maintenance (Rs)
                </label>
                <input
                  id="entry-maint-cost"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  required
                  value={maintenanceCostText}
                  onChange={(e) => setMaintenanceCostText(e.target.value)}
                  className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-center font-bold tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Live profit preview using current PP and maintenance */}
          {preview && (
            <div
              className={`rounded-2xl border px-3.5 py-3 text-xs transition-colors ${
                preview.share < 0
                  ? "border-rose-500/35 bg-rose-500/10"
                  : "border-emerald-500/30 bg-emerald-500/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300">
                <span>
                  Costs: PP{" "}
                  {formatRupees(parseIntMin(ppCostText, 0) ?? entry.ppCost, {
                    withSymbol: true,
                  })}{" "}
                  + Maint{" "}
                  {formatRupees(
                    parseIntMin(maintenanceCostText, 0) ??
                      entry.maintenanceCost,
                    { withSymbol: true }
                  )}{" "}
                  ={" "}
                  <strong className="tabular-nums text-white">
                    {formatRupees(preview.totalCost, { withSymbol: true })}
                  </strong>
                </span>
                <span>
                  Collection:{" "}
                  <strong className="tabular-nums text-white">
                    {formatRupees(preview.collection, { withSymbol: true })}
                  </strong>
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-sm">
                <span className="text-zinc-300">
                  Profit: <ProfitText amount={preview.lobbyProfit} />
                </span>
                <span className="font-semibold text-white">
                  Your share: <ProfitText amount={preview.share} />
                </span>
              </div>
            </div>
          )}

          {entry.resolveRemarkId && !isCreateMode && (
            <div>
              <label
                htmlFor="admin-note-edit"
                className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-400"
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
                className="dark-input min-h-[42px] w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="min-h-[46px] rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 hover:shadow-indigo-400/45 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {saving
                  ? "Saving…"
                  : isCreateMode
                  ? "Save Lobby"
                  : entry.resolveRemarkId
                  ? "Save & Mark Done"
                  : "Save Changes"}
              </span>
            </button>
          </div>

          {/* Delete Entire Record Zone (edit mode only) */}
          {!isCreateMode && (
            <div className="border-t border-white/10 pt-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                  className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete entire record
                </button>
              ) : (
                <div className="animate-pop-in space-y-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3">
                  <p className="text-xs font-medium text-rose-100">
                    Permanently delete{" "}
                    <strong>
                      {formatLobbyFullLabel(
                        entry.lobbyLabel,
                        entry.typeName,
                        entry.lobbyNumber
                      )}
                    </strong>{" "}
                    on <strong>{formatDateDMY(entry.date)}</strong>? All its
                    slot rows and remarks will be removed and day profit will
                    recalculate.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[38px] rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-bold text-zinc-200 hover:bg-black/60"
                    >
                      Keep record
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDeleteRecord}
                      className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
                    >
                      {deleting && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>{deleting ? "Deleting…" : "Confirm Delete"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}
