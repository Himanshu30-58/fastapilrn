"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Loader2,
  MessageSquarePlus,
  Moon,
  Plus,
  Trash2,
} from "lucide-react";
import type { UserLobbyRow } from "@/lib/queries";
import { formatDateDisplay, formatDateTimeIST } from "@/lib/dates";
import {
  DEFAULT_SLOTS_PREFILL,
  MAX_SLOTS_PER_LOBBY,
  type EntryPayload,
} from "@/lib/validation";
import { SignOutButton } from "@/components/SignOutButton";
import { Modal } from "@/components/Modal";
import { LobbyTypeBadge, RemarkStatusBadge } from "@/components/Badges";

interface UserDashboardProps {
  username: string;
  todayIST: string;
  yesterdayIST: string;
  showAfterMidnightHint: boolean;
  initialDate: string;
  initialLobbies: UserLobbyRow[];
}

interface MixedRow {
  id: number;
  price: string;
  slots: string;
}

function isWholePositive(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const num = Number.parseInt(value.trim(), 10);
  if (!Number.isSafeInteger(num) || num < 1) return null;
  return num;
}

function firstUnfilledLobby(lobbies: UserLobbyRow[]): UserLobbyRow | undefined {
  return lobbies.find((l) => !l.entry) ?? lobbies[0];
}

export function UserDashboard({
  username,
  todayIST,
  yesterdayIST,
  showAfterMidnightHint,
  initialDate,
  initialLobbies,
}: UserDashboardProps) {
  const formRef = useRef<HTMLDivElement>(null);
  const nextRowId = useRef(2);

  const [date, setDate] = useState(initialDate);
  const [lobbies, setLobbies] = useState<UserLobbyRow[]>(initialLobbies);
  const [loadingDay, setLoadingDay] = useState(false);

  const defaultLobby = firstUnfilledLobby(initialLobbies);
  const [lobbyId, setLobbyId] = useState(defaultLobby?.lobbyId ?? "");
  const [ran, setRan] = useState(true);
  const [mode, setMode] = useState<"SOLO" | "COLAB">("SOLO");
  const [composition, setComposition] = useState<"SAME" | "MIXED">("SAME");
  const [sameSlots, setSameSlots] = useState(String(DEFAULT_SLOTS_PREFILL));
  const [samePrice, setSamePrice] = useState(
    String(defaultLobby?.defaultPrice ?? 45)
  );
  const [mixedRows, setMixedRows] = useState<MixedRow[]>([
    { id: 1, price: String(defaultLobby?.defaultPrice ?? 45), slots: "" },
  ]);

  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Remark modal state
  const [remarkTarget, setRemarkTarget] = useState<UserLobbyRow | null>(null);
  const [remarkText, setRemarkText] = useState("");
  const [remarkError, setRemarkError] = useState<string | null>(null);
  const [remarkSending, setRemarkSending] = useState(false);

  const selectedLobby = useMemo(
    () => lobbies.find((l) => l.lobbyId === lobbyId) ?? null,
    [lobbies, lobbyId]
  );

  const filledCount = useMemo(
    () => lobbies.filter((l) => Boolean(l.entry)).length,
    [lobbies]
  );

  const mixedTotalSlots = useMemo(() => {
    return mixedRows.reduce((sum, row) => {
      const n = /^\d+$/.test(row.slots.trim())
        ? Number.parseInt(row.slots.trim(), 10)
        : 0;
      return sum + n;
    }, 0);
  }, [mixedRows]);

  function resetFormForLobby(target: UserLobbyRow | undefined) {
    setRan(true);
    setMode("SOLO");
    setComposition("SAME");
    setSameSlots(String(DEFAULT_SLOTS_PREFILL));
    const defPrice = String(target?.defaultPrice ?? 45);
    setSamePrice(defPrice);
    setMixedRows([{ id: nextRowId.current++, price: defPrice, slots: "" }]);
    setFormError(null);
  }

  async function loadDate(newDate: string) {
    if (!newDate || newDate > todayIST) return;
    setDate(newDate);
    setLoadingDay(true);
    setFormError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/user/day?date=${encodeURIComponent(newDate)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        throw new Error("Failed to load lobbies.");
      }
      const data = (await res.json()) as {
        date: string;
        lobbies: UserLobbyRow[];
      };
      setLobbies(data.lobbies);
      const next = firstUnfilledLobby(data.lobbies);
      setLobbyId(next?.lobbyId ?? "");
      resetFormForLobby(next);
      window.history.replaceState(null, "", newDate === todayIST ? "/" : `/?date=${newDate}`);
    } catch {
      setFormError("Could not load lobbies for that date. Please try again.");
    } finally {
      setLoadingDay(false);
    }
  }

  function handleLobbyChange(newLobbyId: string) {
    setLobbyId(newLobbyId);
    const target = lobbies.find((l) => l.lobbyId === newLobbyId);
    if (target) {
      const defPrice = String(target.defaultPrice);
      setSamePrice(defPrice);
      setMixedRows((prev) =>
        prev.length === 1 && !prev[0].slots
          ? [{ ...prev[0], price: defPrice }]
          : prev
      );
    }
    setFormError(null);
  }

  function buildValidatedPayload(): { error: string } | { payload: EntryPayload } {
    if (!selectedLobby) {
      return { error: "Please select a lobby." } as const;
    }
    if (selectedLobby.entry) {
      return {
        error:
          "This lobby is already filled for the selected date. Use the Remark button below to request a change.",
      } as const;
    }
    if (date > todayIST) {
      return { error: "You cannot submit entries for a future date." } as const;
    }

    if (!ran) {
      return {
        payload: {
          date,
          lobbyId: selectedLobby.lobbyId,
          status: "CANCELLED",
          mode,
          composition: "SAME",
          slotGroups: [],
        },
      };
    }

    if (composition === "SAME") {
      const slots = isWholePositive(sameSlots);
      const price = isWholePositive(samePrice);
      if (slots === null || slots > MAX_SLOTS_PER_LOBBY) {
        return {
          error: `Slots sold must be a whole number from 1 to ${MAX_SLOTS_PER_LOBBY}.`,
        };
      }
      if (price === null) {
        return {
          error: "Price per slot must be a whole number of 1 or more.",
        };
      }
      return {
        payload: {
          date,
          lobbyId: selectedLobby.lobbyId,
          status: "RAN",
          mode,
          composition: "SAME",
          slotGroups: [{ price, slots }],
        },
      };
    }

    const groups: Array<{ price: number; slots: number }> = [];
    for (let i = 0; i < mixedRows.length; i += 1) {
      const row = mixedRows[i];
      const price = isWholePositive(row.price);
      const slots = isWholePositive(row.slots);
      if (price === null) {
        return {
          error: `Row ${i + 1}: Price per slot must be a whole number of 1 or more.`,
        };
      }
      if (slots === null || slots > MAX_SLOTS_PER_LOBBY) {
        return {
          error: `Row ${i + 1}: Slots must be a whole number from 1 to ${MAX_SLOTS_PER_LOBBY}.`,
        };
      }
      groups.push({ price, slots });
    }

    const total = groups.reduce((s, g) => s + g.slots, 0);
    if (total > MAX_SLOTS_PER_LOBBY) {
      return {
        error: `All rows together cannot exceed ${MAX_SLOTS_PER_LOBBY} slots (currently ${total}).`,
      };
    }

    return {
      payload: {
        date,
        lobbyId: selectedLobby.lobbyId,
        status: "RAN",
        mode,
        composition: "MIXED",
        slotGroups: groups,
      },
    };
  }

  function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    const result = buildValidatedPayload();
    if ("error" in result) {
      setFormError(result.error ?? "Please check the form values.");
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmSave() {
    const result = buildValidatedPayload();
    if ("error" in result) {
      setConfirmOpen(false);
      setFormError(result.error ?? "Please check the form values.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        setConfirmOpen(false);
        setFormError(data.error || "Could not save entry.");
        return;
      }

      setConfirmOpen(false);
      // Reload current date so the filled list updates immediately from Postgres
      const refreshRes = await fetch(
        `/api/user/day?date=${encodeURIComponent(date)}`,
        { cache: "no-store" }
      );
      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          lobbies: UserLobbyRow[];
        };
        setLobbies(refreshed.lobbies);
        const nextLobby = firstUnfilledLobby(refreshed.lobbies);
        setLobbyId(nextLobby?.lobbyId ?? "");
        resetFormForLobby(nextLobby);
      }
      setSuccessMsg(
        `Saved ${selectedLobby?.label} (${selectedLobby?.typeName}) for ${formatDateDisplay(date)}.`
      );
    } catch {
      setConfirmOpen(false);
      setFormError("Network error while saving. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function addMixedRow() {
    const fallbackPrice = selectedLobby
      ? String(selectedLobby.defaultPrice)
      : "45";
    setMixedRows((prev) => [
      ...prev,
      { id: nextRowId.current++, price: fallbackPrice, slots: "" },
    ]);
  }

  function removeMixedRow(rowId: number) {
    setMixedRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== rowId) : prev));
  }

  function updateMixedRow(rowId: number, field: "price" | "slots", value: string) {
    setMixedRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  }

  function jumpToLobby(target: UserLobbyRow) {
    handleLobbyChange(target.lobbyId);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSendRemark(e: React.FormEvent) {
    e.preventDefault();
    if (!remarkTarget?.entry) return;
    setRemarkError(null);
    if (remarkText.trim().length < 3) {
      setRemarkError("Please describe the change you need.");
      return;
    }

    setRemarkSending(true);
    try {
      const res = await fetch("/api/remarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: remarkTarget.entry.id,
          message: remarkText.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        remark?: {
          id: string;
          message: string;
          status: "PENDING" | "DONE" | "REJECTED";
          adminNote: string | null;
          createdAt: string;
          resolvedAt: string | null;
        };
      };
      if (!res.ok) {
        setRemarkError(data.error || "Could not send remark.");
        return;
      }

      if (data.remark) {
        const createdRemark = data.remark;
        setLobbies((prev) =>
          prev.map((l) =>
            l.lobbyId === remarkTarget.lobbyId && l.entry
              ? {
                  ...l,
                  entry: {
                    ...l.entry,
                    remarks: [createdRemark, ...l.entry.remarks],
                  },
                }
              : l
          )
        );
      }
      setRemarkText("");
      setRemarkTarget(null);
      setSuccessMsg(
        `Remark sent for ${remarkTarget.label} (${remarkTarget.typeName}).`
      );
    } catch {
      setRemarkError("Network error. Please try again.");
    } finally {
      setRemarkSending(false);
    }
  }

  const confirmedSummary = confirmOpen ? buildValidatedPayload() : null;
  const confirmedPayload =
    confirmedSummary && "payload" in confirmedSummary && confirmedSummary.payload
      ? confirmedSummary.payload
      : null;
  const allFilledForDate = filledCount === lobbies.length && lobbies.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Sticky mobile-friendly header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <LayoutGrid className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900">
                Lobby Slot Tracker
              </h1>
              <p className="text-xs text-slate-500">Signed in as {username}</p>
            </div>
          </div>
          <SignOutButton />
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 pt-5">
        {/* After-midnight IST helper */}
        {showAfterMidnightHint && date === todayIST && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
            <Moon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <p className="font-medium">Filling the 11 pm–1 am lobby?</p>
              <p className="mt-0.5 text-indigo-700">
                That lobby belongs to the day it started.{" "}
                <button
                  type="button"
                  onClick={() => loadDate(yesterdayIST)}
                  className="font-semibold underline underline-offset-2"
                >
                  Switch to Yesterday
                </button>
              </p>
            </div>
          </div>
        )}

        {/* Date Selector Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="entry-date"
              className="text-sm font-semibold text-slate-800"
            >
              Date (IST)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => loadDate(todayIST)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  date === todayIST
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => loadDate(yesterdayIST)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  date === yesterdayIST
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-3">
            <input
              id="entry-date"
              type="date"
              max={todayIST}
              value={date}
              onChange={(e) => loadDate(e.target.value)}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {loadingDay && (
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            )}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Showing {formatDateDisplay(date)} · {filledCount} of {lobbies.length}{" "}
            lobbies filled
          </p>
        </section>

        {/* Feedback Banners */}
        {successMsg && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{formError}</span>
          </div>
        )}

        {/* Entry Form Card */}
        <section
          ref={formRef}
          className="scroll-mt-20 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Record a lobby</h2>
            {selectedLobby && <LobbyTypeBadge typeName={selectedLobby.typeName} />}
          </div>

          {allFilledForDate ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-5 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-600" />
              <p className="font-semibold text-emerald-900">
                All 8 lobbies are filled for this date!
              </p>
              <p className="mt-1 text-sm text-emerald-700">
                Need a correction? Tap Remark on any lobby below.
              </p>
            </div>
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-5">
              {/* Lobby Time Dropdown */}
              <div>
                <label
                  htmlFor="lobby-select"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Lobby time
                </label>
                <select
                  id="lobby-select"
                  value={lobbyId}
                  onChange={(e) => handleLobbyChange(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {lobbies.map((l) => (
                    <option
                      key={l.lobbyId}
                      value={l.lobbyId}
                      disabled={Boolean(l.entry)}
                    >
                      {l.label} ({l.typeName})
                      {l.entry ? " — Filled" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Did it run? */}
              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Did it run?
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRan(true)}
                    className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                      ran
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setRan(false)}
                    className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                      !ran
                        ? "border-red-600 bg-red-600 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    No (Cancelled)
                  </button>
                </div>
                {!ran && (
                  <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    Cancelled lobbies are saved with no slots.
                  </p>
                )}
              </div>

              {/* Solo or Colab */}
              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Solo or Colab
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode("SOLO")}
                    className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                      mode === "SOLO"
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("COLAB")}
                    className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                      mode === "COLAB"
                        ? "border-amber-500 bg-amber-500 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Colab
                  </button>
                </div>
              </div>

              {/* Slot Composition (only when lobby ran) */}
              {ran && (
                <>
                  <div>
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Slot composition
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setComposition("SAME")}
                        className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                          composition === "SAME"
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        Same
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposition("MIXED")}
                        className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                          composition === "MIXED"
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        Mixed
                      </button>
                    </div>
                  </div>

                  {composition === "SAME" ? (
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <div>
                        <label
                          htmlFor="same-slots"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                        >
                          Slots sold
                        </label>
                        <input
                          id="same-slots"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={MAX_SLOTS_PER_LOBBY}
                          step={1}
                          required
                          value={sameSlots}
                          onChange={(e) => setSameSlots(e.target.value)}
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-lg font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <p className="mt-1 text-xs text-slate-500">
                          Max {MAX_SLOTS_PER_LOBBY}
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="same-price"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                        >
                          Price per slot (Rs)
                        </label>
                        <input
                          id="same-price"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          required
                          value={samePrice}
                          onChange={(e) => setSamePrice(e.target.value)}
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-lg font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <p className="mt-1 text-xs text-slate-500">
                          Default ₹{selectedLobby?.defaultPrice ?? 45}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                          Price &amp; slot rows
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                            mixedTotalSlots > MAX_SLOTS_PER_LOBBY
                              ? "bg-red-100 text-red-700"
                              : "bg-indigo-100 text-indigo-700"
                          }`}
                        >
                          {mixedTotalSlots} / {MAX_SLOTS_PER_LOBBY} slots
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {mixedRows.map((row, idx) => (
                          <div
                            key={row.id}
                            className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
                          >
                            <div className="flex-1">
                              <label
                                htmlFor={`mix-price-${row.id}`}
                                className="mb-1 block text-xs font-medium text-slate-500"
                              >
                                Price (Rs)
                              </label>
                              <input
                                id={`mix-price-${row.id}`}
                                type="number"
                                inputMode="numeric"
                                min={1}
                                step={1}
                                required
                                placeholder="e.g. 45"
                                value={row.price}
                                onChange={(e) =>
                                  updateMixedRow(row.id, "price", e.target.value)
                                }
                                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                            </div>
                            <div className="flex-1">
                              <label
                                htmlFor={`mix-slots-${row.id}`}
                                className="mb-1 block text-xs font-medium text-slate-500"
                              >
                                Slots
                              </label>
                              <input
                                id={`mix-slots-${row.id}`}
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={MAX_SLOTS_PER_LOBBY}
                                step={1}
                                required
                                placeholder="e.g. 10"
                                value={row.slots}
                                onChange={(e) =>
                                  updateMixedRow(row.id, "slots", e.target.value)
                                }
                                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-semibold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                            </div>
                            {mixedRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeMixedRow(row.id)}
                                aria-label={`Remove row ${idx + 1}`}
                                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={addMixedRow}
                        className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
                      >
                        <Plus className="h-4 w-4" />
                        Add more
                      </button>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={Boolean(selectedLobby?.entry)}
                className="flex min-h-[50px] w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-50"
              >
                Review &amp; Submit
              </button>
            </form>
          )}
        </section>

        {/* My Filled Lobbies List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold text-slate-900">
              My filled lobbies
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {filledCount} / {lobbies.length} filled
            </span>
          </div>

          <div className="space-y-2.5">
            {lobbies.map((lobby) => {
              const entry = lobby.entry;
              return (
                <article
                  key={lobby.lobbyId}
                  className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                    entry
                      ? "border-slate-200/90"
                      : "border-dashed border-slate-300 bg-white/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex items-center gap-1 font-semibold text-slate-900">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {lobby.label}
                        </span>
                        <LobbyTypeBadge typeName={lobby.typeName} />
                      </div>

                      {entry ? (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              entry.mode === "COLAB"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {entry.mode === "COLAB" ? "Colab" : "Solo"}
                          </span>
                          {entry.status === "CANCELLED" ? (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                              Cancelled
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                              Ran
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-slate-500">Not filled yet</p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      {entry ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          Filled
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => jumpToLobby(lobby)}
                          className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                        >
                          Fill
                        </button>
                      )}
                    </div>
                  </div>

                  {entry && (
                    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm text-slate-700">
                          {entry.status === "CANCELLED" ? (
                            <span className="text-red-600">
                              No slots sold (Cancelled)
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {entry.slotGroups.map((sg, i) => (
                                <span
                                  key={i}
                                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-800"
                                >
                                  ₹{sg.price} × {sg.slots}{" "}
                                  {sg.slots === 1 ? "slot" : "slots"}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setRemarkTarget(lobby);
                            setRemarkText("");
                            setRemarkError(null);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                          Remark
                        </button>
                      </div>

                      {entry.remarks.length > 0 && (
                        <div className="space-y-1.5">
                          {entry.remarks.map((r) => (
                            <div
                              key={r.id}
                              className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <RemarkStatusBadge status={r.status} />
                                <span className="text-slate-400">
                                  {formatDateTimeIST(r.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1 text-slate-700">{r.message}</p>
                              {r.adminNote && (
                                <p className="mt-1 text-slate-500">
                                  <span className="font-semibold">Admin:</span>{" "}
                                  {r.adminNote}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {/* Confirmation Summary Modal (NO profit / cost shown to user) */}
      <Modal
        open={confirmOpen}
        onClose={() => !submitting && setConfirmOpen(false)}
        title="Confirm lobby entry"
        subtitle="Please check the details carefully. Submitted entries are read-only."
      >
        {confirmedPayload && (
          <div className="space-y-4">
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 text-sm">
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-slate-500">Date</dt>
                <dd className="font-semibold text-slate-900">
                  {formatDateDisplay(confirmedPayload.date)}
                </dd>
              </div>
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-slate-500">Lobby</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedLobby?.label} ({selectedLobby?.typeName})
                </dd>
              </div>
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-slate-500">Did it run?</dt>
                <dd
                  className={`font-semibold ${
                    confirmedPayload.status === "CANCELLED"
                      ? "text-red-600"
                      : "text-emerald-700"
                  }`}
                >
                  {confirmedPayload.status === "CANCELLED"
                    ? "No (Cancelled)"
                    : "Yes"}
                </dd>
              </div>
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-slate-500">Mode</dt>
                <dd className="font-semibold text-slate-900">
                  {confirmedPayload.mode === "COLAB" ? "Colab" : "Solo"}
                </dd>
              </div>
              {confirmedPayload.status === "RAN" && (
                <>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className="text-slate-500">Composition</dt>
                    <dd className="font-semibold text-slate-900">
                      {confirmedPayload.composition === "MIXED"
                        ? "Mixed"
                        : "Same"}
                    </dd>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <dt className="mb-1.5 text-slate-500">Slots sold</dt>
                    <dd className="space-y-1">
                      {confirmedPayload.slotGroups.map(
                        (sg: { price: number; slots: number }, i: number) => (
                          <div
                            key={i}
                            className="flex justify-between font-semibold tabular-nums text-slate-900"
                          >
                            <span>
                              {sg.slots} {sg.slots === 1 ? "slot" : "slots"}
                            </span>
                            <span>@ ₹{sg.price} each</span>
                          </div>
                        )
                      )}
                      <div className="flex justify-between border-t border-slate-200 pt-1 text-xs font-bold tabular-nums text-slate-700">
                        <span>Total slots</span>
                        <span>
                          {confirmedPayload.slotGroups.reduce(
                            (s: number, g: { price: number; slots: number }) =>
                              s + g.slots,
                            0
                          )}
                        </span>
                      </div>
                    </dd>
                  </div>
                </>
              )}
            </dl>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Go back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSave}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? "Saving…" : "Confirm & Save"}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Send Remark Modal */}
      <Modal
        open={Boolean(remarkTarget)}
        onClose={() => !remarkSending && setRemarkTarget(null)}
        title="Request a change"
        subtitle={
          remarkTarget
            ? `${formatDateDisplay(date)} · ${remarkTarget.label} (${remarkTarget.typeName})`
            : undefined
        }
      >
        <form onSubmit={handleSendRemark} className="space-y-4">
          {remarkError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {remarkError}
            </div>
          )}
          <div>
            <label
              htmlFor="remark-message"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              What needs to be changed?
            </label>
            <textarea
              id="remark-message"
              rows={4}
              maxLength={500}
              required
              value={remarkText}
              onChange={(e) => setRemarkText(e.target.value)}
              placeholder="e.g. Actually 10 slots were at 45 and 8 slots were at 40, not all 18 at 45."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="mt-1 text-right text-xs text-slate-400">
              {remarkText.length} / 500
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={remarkSending}
              onClick={() => setRemarkTarget(null)}
              className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={remarkSending}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {remarkSending && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{remarkSending ? "Sending…" : "Send Remark"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
