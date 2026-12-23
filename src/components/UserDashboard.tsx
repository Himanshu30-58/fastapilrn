"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Loader2,
  MessageSquarePlus,
  Moon,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { UserLobbyRow } from "@/lib/queries";
import {
  formatDateDisplay,
  formatDateDMY,
  formatDateTimeIST,
  IST_TIMEZONE,
} from "@/lib/dates";
import {
  DEFAULT_SLOTS_PREFILL,
  MAX_SLOTS_PER_LOBBY,
  type EntryPayload,
} from "@/lib/validation";
import { SignOutButton } from "@/components/SignOutButton";
import { Modal } from "@/components/Modal";
import { LobbyTypeBadge, RemarkStatusBadge } from "@/components/Badges";
import { DatePickerDMY } from "@/components/DatePickerDMY";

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
  const [liveTimeIST, setLiveTimeIST] = useState<string>("");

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

  // Subtle living IST clock in header
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    const update = () => setLiveTimeIST(fmt.format(new Date()));
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedLobby = useMemo(
    () => lobbies.find((l) => l.lobbyId === lobbyId) ?? null,
    [lobbies, lobbyId]
  );

  const filledCount = useMemo(
    () => lobbies.filter((l) => Boolean(l.entry)).length,
    [lobbies]
  );

  const progressPct = lobbies.length
    ? Math.round((filledCount / lobbies.length) * 100)
    : 0;

  const mixedTotalSlots = useMemo(() => {
    return mixedRows.reduce((sum, row) => {
      const n = /^\d+$/.test(row.slots.trim())
        ? Number.parseInt(row.slots.trim(), 10)
        : 0;
      return sum + n;
    }, 0);
  }, [mixedRows]);

  const mixedPct = Math.min(
    100,
    Math.round((mixedTotalSlots / MAX_SLOTS_PER_LOBBY) * 100)
  );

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
      window.history.replaceState(
        null,
        "",
        newDate === todayIST ? "/" : `/?date=${newDate}`
      );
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
      return { error: "Please select a lobby." };
    }
    if (selectedLobby.entry) {
      return {
        error:
          "This lobby is already filled for the selected date. Use the Remark button below to request a change.",
      };
    }
    if (date > todayIST) {
      return { error: "You cannot submit entries for a future date." };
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
    setMixedRows((prev) =>
      prev.length > 1 ? prev.filter((r) => r.id !== rowId) : prev
    );
  }

  function updateMixedRow(
    rowId: number,
    field: "price" | "slots",
    value: string
  ) {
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
    <div className="min-h-screen pb-14">
      {/* Frosted glass sticky header */}
      <header className="glass-header sticky top-0 z-30 border-b border-slate-200/70">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="animate-shimmer flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <LayoutGrid className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight tracking-tight text-slate-900">
                Lobby Slot Tracker
              </h1>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>{username}</span>
                {liveTimeIST && (
                  <span className="text-slate-400">· {liveTimeIST} IST</span>
                )}
              </div>
            </div>
          </div>
          <SignOutButton />
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {/* After-midnight IST helper */}
        {showAfterMidnightHint && date === todayIST && (
          <div className="animate-fade-in-up flex items-start gap-3 rounded-2xl border border-indigo-200/90 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3.5 text-sm text-white shadow-lg shadow-indigo-500/20">
            <Moon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-100" />
            <div>
              <p className="font-bold">Filling the 11 pm–1 am lobby?</p>
              <p className="mt-0.5 text-indigo-100">
                That lobby belongs to the day it started ({formatDateDMY(yesterdayIST)}).{" "}
                <button
                  type="button"
                  onClick={() => loadDate(yesterdayIST)}
                  className="font-bold underline decoration-2 underline-offset-2 hover:text-white"
                >
                  Switch to Yesterday
                </button>
              </p>
            </div>
          </div>
        )}

        {/* Living Date + Day Progress Hero Card */}
        <section className="glass-card animate-fade-in-up rounded-3xl border border-white/80 p-4 shadow-lg shadow-indigo-950/[0.04] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="entry-date"
              className="text-xs font-bold uppercase tracking-wider text-slate-500"
            >
              Active Date (IST)
            </label>
            <div className="flex items-center gap-1.5 rounded-full bg-slate-100/90 p-1">
              <button
                type="button"
                onClick={() => loadDate(todayIST)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-all duration-200 ${
                  date === todayIST
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => loadDate(yesterdayIST)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-all duration-200 ${
                  date === yesterdayIST
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2.5">
            <DatePickerDMY
              id="entry-date"
              value={date}
              max={todayIST}
              today={todayIST}
              onChange={loadDate}
              className="flex-1"
            />
            {loadingDay && (
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            )}
          </div>

          {/* Animated 8-lobby completion progress bar */}
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">
                {formatDateDisplay(date)}
              </span>
              <span className="font-bold tabular-nums text-indigo-700">
                {filledCount} / {lobbies.length} filled ({progressPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{ width: `${progressPct}%` }}
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  allFilledForDate
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                    : "animate-gradient bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500"
                }`}
              />
            </div>

            {/* Interactive 8-lobby quick dots */}
            <div className="grid grid-cols-8 gap-1.5 pt-1">
              {lobbies.map((l) => {
                const isFilled = Boolean(l.entry);
                const isCancelled = l.entry?.status === "CANCELLED";
                const isSelected = l.lobbyId === lobbyId && !allFilledForDate;
                return (
                  <button
                    key={l.lobbyId}
                    type="button"
                    disabled={isFilled}
                    title={`${l.label} (${l.typeName}) — ${
                      isCancelled ? "Cancelled" : isFilled ? "Filled" : "Not filled"
                    }`}
                    onClick={() => jumpToLobby(l)}
                    className={`h-2.5 rounded-full transition-all duration-200 ${
                      isCancelled
                        ? "bg-red-400"
                        : isFilled
                        ? "bg-emerald-500"
                        : isSelected
                        ? "bg-indigo-600 ring-2 ring-indigo-300 ring-offset-1"
                        : "bg-slate-200 hover:bg-indigo-300"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Feedback Banners */}
        {successMsg && (
          <div
            role="status"
            className="animate-pop-in flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/95 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="animate-pop-in flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/95 px-4 py-3 text-sm font-medium text-red-700 shadow-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{formError}</span>
          </div>
        )}

        {/* Entry Form Card */}
        <section
          ref={formRef}
          className="glass-card animate-fade-in-up scroll-mt-20 rounded-3xl border border-white/80 p-5 shadow-lg shadow-indigo-950/[0.04]"
          style={{ animationDelay: "60ms" }}
        >
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                Record a lobby
              </h2>
              <p className="text-xs text-slate-500">
                One entry per lobby · saved securely for {formatDateDMY(date)}
              </p>
            </div>
            {selectedLobby && <LobbyTypeBadge typeName={selectedLobby.typeName} />}
          </div>

          {allFilledForDate ? (
            <div className="animate-pop-in rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 px-5 py-7 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                <Sparkles className="h-6 w-6" />
              </div>
              <p className="text-base font-extrabold text-emerald-950">
                All 8 lobbies complete for {formatDateDMY(date)}!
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
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                >
                  Lobby time
                </label>
                <select
                  id="lobby-select"
                  value={lobbyId}
                  onChange={(e) => handleLobbyChange(e.target.value)}
                  className="min-h-[50px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 font-semibold text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Did it run?
                </span>
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100/90 p-1">
                  <button
                    type="button"
                    onClick={() => setRan(true)}
                    className={`min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                      ran
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setRan(false)}
                    className={`min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                      !ran
                        ? "bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-500/25"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    No (Cancelled)
                  </button>
                </div>
                {!ran && (
                  <p className="animate-pop-in mt-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                    Cancelled lobbies are saved with no slots.
                  </p>
                )}
              </div>

              {/* Solo or Colab */}
              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Solo or Colab
                </span>
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100/90 p-1">
                  <button
                    type="button"
                    onClick={() => setMode("SOLO")}
                    className={`min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                      mode === "SOLO"
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("COLAB")}
                    className={`min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                      mode === "COLAB"
                        ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Colab
                  </button>
                </div>
              </div>

              {/* Slot Composition (only when lobby ran) */}
              {ran && (
                <div className="animate-fade-in-up space-y-4">
                  <div>
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Slot composition
                    </span>
                    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100/90 p-1">
                      <button
                        type="button"
                        onClick={() => setComposition("SAME")}
                        className={`min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                          composition === "SAME"
                            ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Same
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposition("MIXED")}
                        className={`min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                          composition === "MIXED"
                            ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Mixed
                      </button>
                    </div>
                  </div>

                  {composition === "SAME" ? (
                    <div className="animate-pop-in grid grid-cols-2 gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50/60 p-4">
                      <div>
                        <label
                          htmlFor="same-slots"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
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
                          className="min-h-[52px] w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-center text-xl font-extrabold tabular-nums text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <p className="mt-1.5 text-center text-[11px] font-medium text-slate-500">
                          Max {MAX_SLOTS_PER_LOBBY} slots
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="same-price"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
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
                          className="min-h-[52px] w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-center text-xl font-extrabold tabular-nums text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <p className="mt-1.5 text-center text-[11px] font-medium text-slate-500">
                          Default ₹{selectedLobby?.defaultPrice ?? 45}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="animate-pop-in space-y-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50/60 p-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                            Price &amp; slot rows
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums transition-colors ${
                              mixedTotalSlots > MAX_SLOTS_PER_LOBBY
                                ? "bg-red-100 text-red-700"
                                : "bg-indigo-100 text-indigo-700"
                            }`}
                          >
                            {mixedTotalSlots} / {MAX_SLOTS_PER_LOBBY} slots
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            style={{ width: `${mixedPct}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${
                              mixedTotalSlots > MAX_SLOTS_PER_LOBBY
                                ? "bg-red-500"
                                : "bg-indigo-600"
                            }`}
                          />
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {mixedRows.map((row, idx) => (
                          <div
                            key={row.id}
                            className="animate-pop-in flex items-end gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm"
                          >
                            <div className="flex-1">
                              <label
                                htmlFor={`mix-price-${row.id}`}
                                className="mb-1 block text-[11px] font-semibold text-slate-500"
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
                                className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3 py-2 text-center font-bold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                            </div>
                            <div className="flex-1">
                              <label
                                htmlFor={`mix-slots-${row.id}`}
                                className="mb-1 block text-[11px] font-semibold text-slate-500"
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
                                className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3 py-2 text-center font-bold tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                            </div>
                            {mixedRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeMixedRow(row.id)}
                                aria-label={`Remove row ${idx + 1}`}
                                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100 active:scale-95"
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
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-indigo-300 bg-white px-3 py-2 text-sm font-bold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 active:scale-[0.99]"
                      >
                        <Plus className="h-4 w-4" />
                        Add more
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={Boolean(selectedLobby?.entry)}
                className="animate-shimmer flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-4 py-3 text-base font-bold text-white shadow-lg shadow-indigo-500/25 transition-all duration-200 hover:shadow-indigo-500/40 active:scale-[0.98] disabled:opacity-50"
              >
                Review &amp; Submit
              </button>
            </form>
          )}
        </section>

        {/* My Filled Lobbies List */}
        <section
          className="animate-fade-in-up space-y-3"
          style={{ animationDelay: "120ms" }}
        >
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              My filled lobbies
            </h2>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold tabular-nums text-slate-600 shadow-sm ring-1 ring-slate-200/80">
              {filledCount} / {lobbies.length} filled
            </span>
          </div>

          <div className="space-y-2.5">
            {lobbies.map((lobby, idx) => {
              const entry = lobby.entry;
              const isCancelled = entry?.status === "CANCELLED";
              return (
                <article
                  key={lobby.lobbyId}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className={`card-lift animate-fade-in-up rounded-2xl border p-4 ${
                    entry
                      ? isCancelled
                        ? "border-red-200/90 border-l-4 border-l-red-500 bg-white shadow-sm"
                        : "border-slate-200/80 border-l-4 border-l-emerald-500 bg-white shadow-sm"
                      : "border-dashed border-slate-300 bg-white/75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex items-center gap-1.5 font-bold text-slate-900">
                          <Clock className="h-3.5 w-3.5 text-indigo-500" />
                          {lobby.label}
                        </span>
                        <LobbyTypeBadge typeName={lobby.typeName} />
                      </div>

                      {entry ? (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-bold ${
                              entry.mode === "COLAB"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {entry.mode === "COLAB" ? "Colab" : "Solo"}
                          </span>
                          {isCancelled ? (
                            <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-red-700">
                              Cancelled
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-700">
                              Ran
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs font-medium text-slate-400">
                          Not filled yet
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      {entry ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Filled
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => jumpToLobby(lobby)}
                          className="rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200/80 transition hover:bg-indigo-600 hover:text-white active:scale-95"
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
                          {isCancelled ? (
                            <span className="font-medium text-red-600">
                              No slots sold (Cancelled)
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {entry.slotGroups.map((sg, i) => (
                                <span
                                  key={i}
                                  className="rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-800 ring-1 ring-slate-200/70"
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
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95"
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
                              className="rounded-xl border border-slate-100 bg-slate-50/90 px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <RemarkStatusBadge status={r.status} />
                                <span className="tabular-nums text-slate-400">
                                  {formatDateTimeIST(r.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1.5 font-medium text-slate-700">
                                {r.message}
                              </p>
                              {r.adminNote && (
                                <p className="mt-1 rounded-lg bg-white px-2.5 py-1.5 text-slate-600 ring-1 ring-slate-200/70">
                                  <span className="font-bold text-slate-800">
                                    Admin:
                                  </span>{" "}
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
            <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/80 text-sm">
              <div className="flex justify-between px-4 py-3">
                <dt className="text-slate-500">Date</dt>
                <dd className="font-bold tabular-nums text-slate-900">
                  {formatDateDisplay(confirmedPayload.date)}
                </dd>
              </div>
              <div className="flex justify-between px-4 py-3">
                <dt className="text-slate-500">Lobby</dt>
                <dd className="font-bold text-slate-900">
                  {selectedLobby?.label} ({selectedLobby?.typeName})
                </dd>
              </div>
              <div className="flex justify-between px-4 py-3">
                <dt className="text-slate-500">Did it run?</dt>
                <dd
                  className={`font-bold ${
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
              <div className="flex justify-between px-4 py-3">
                <dt className="text-slate-500">Mode</dt>
                <dd className="font-bold text-slate-900">
                  {confirmedPayload.mode === "COLAB" ? "Colab" : "Solo"}
                </dd>
              </div>
              {confirmedPayload.status === "RAN" && (
                <>
                  <div className="flex justify-between px-4 py-3">
                    <dt className="text-slate-500">Composition</dt>
                    <dd className="font-bold text-slate-900">
                      {confirmedPayload.composition === "MIXED"
                        ? "Mixed"
                        : "Same"}
                    </dd>
                  </div>
                  <div className="px-4 py-3">
                    <dt className="mb-1.5 text-slate-500">Slots sold</dt>
                    <dd className="space-y-1">
                      {confirmedPayload.slotGroups.map(
                        (sg: { price: number; slots: number }, i: number) => (
                          <div
                            key={i}
                            className="flex justify-between font-bold tabular-nums text-slate-900"
                          >
                            <span>
                              {sg.slots} {sg.slots === 1 ? "slot" : "slots"}
                            </span>
                            <span>@ ₹{sg.price} each</span>
                          </div>
                        )
                      )}
                      <div className="flex justify-between border-t border-slate-200 pt-1.5 text-xs font-extrabold tabular-nums text-indigo-700">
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
                className="min-h-[48px] rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60"
              >
                Go back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSave}
                className="animate-shimmer flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:shadow-indigo-500/40 active:scale-[0.98] disabled:opacity-60"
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
              className="mb-1.5 block text-sm font-semibold text-slate-700"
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
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="mt-1 text-right text-xs tabular-nums text-slate-400">
              {remarkText.length} / 500
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={remarkSending}
              onClick={() => setRemarkTarget(null)}
              className="min-h-[46px] rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={remarkSending}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:shadow-indigo-500/40 active:scale-[0.98] disabled:opacity-60"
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
