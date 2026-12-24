"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";
import { calculateBreakEvenSlots, formatRupees } from "@/lib/profit";
import { LobbyTypeBadge } from "@/components/Badges";

interface LobbyTypeItem {
  id: string;
  code: string;
  name: string;
  defaultPrice: number;
  ppCost: number;
  maintenanceCost: number;
}

export function SettingsManager({
  lobbyTypes,
  userUsername,
}: {
  lobbyTypes: LobbyTypeItem[];
  userUsername: string | null;
}) {
  const router = useRouter();

  const [drafts, setDrafts] = useState<
    Record<string, { defaultPrice: string; ppCost: string; maintenanceCost: string }>
  >(() =>
    Object.fromEntries(
      lobbyTypes.map((lt) => [
        lt.id,
        {
          defaultPrice: String(lt.defaultPrice),
          ppCost: String(lt.ppCost),
          maintenanceCost: String(lt.maintenanceCost),
        },
      ])
    )
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [typeNotice, setTypeNotice] = useState<{
    id: string;
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  // Reset user password state
  const [newUserPassword, setNewUserPassword] = useState("");
  const [confirmUserPassword, setConfirmUserPassword] = useState("");
  const [resettingUser, setResettingUser] = useState(false);
  const [userPwNotice, setUserPwNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  // Change admin password state
  const [currentAdminPassword, setCurrentAdminPassword] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");
  const [changingAdminPw, setChangingAdminPw] = useState(false);
  const [adminPwNotice, setAdminPwNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  async function saveLobbyType(lt: LobbyTypeItem) {
    const draft = drafts[lt.id];
    setTypeNotice(null);

    const parseIntVal = (s: string, min: number) => {
      if (!/^\d+$/.test(s.trim())) return null;
      const n = Number.parseInt(s.trim(), 10);
      return n >= min ? n : null;
    };

    const defaultPrice = parseIntVal(draft.defaultPrice, 1);
    const ppCost = parseIntVal(draft.ppCost, 0);
    const maintenanceCost = parseIntVal(draft.maintenanceCost, 0);

    if (defaultPrice === null) {
      setTypeNotice({
        id: lt.id,
        kind: "err",
        text: "Default price must be a whole number of 1 or more.",
      });
      return;
    }
    if (ppCost === null || maintenanceCost === null) {
      setTypeNotice({
        id: lt.id,
        kind: "err",
        text: "PP cost and maintenance must be whole numbers of 0 or more.",
      });
      return;
    }

    setSavingId(lt.id);
    try {
      const res = await fetch(`/api/admin/lobby-types/${lt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultPrice, ppCost, maintenanceCost }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setTypeNotice({
          id: lt.id,
          kind: "err",
          text: data.error || "Failed to save settings.",
        });
        return;
      }
      setTypeNotice({
        id: lt.id,
        kind: "ok",
        text: `Saved ${lt.name} defaults. Past entries remain unchanged.`,
      });
      router.refresh();
    } catch {
      setTypeNotice({
        id: lt.id,
        kind: "err",
        text: "Network error while saving.",
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleResetUserPassword(e: React.FormEvent) {
    e.preventDefault();
    setUserPwNotice(null);
    if (newUserPassword.length < 8) {
      setUserPwNotice({
        kind: "err",
        text: "Password must be at least 8 characters.",
      });
      return;
    }
    if (newUserPassword !== confirmUserPassword) {
      setUserPwNotice({ kind: "err", text: "Passwords do not match." });
      return;
    }

    setResettingUser(true);
    try {
      const res = await fetch("/api/admin/reset-user-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: newUserPassword }),
      });
      const data = (await res.json()) as { error?: string; username?: string };
      if (!res.ok) {
        setUserPwNotice({
          kind: "err",
          text: data.error || "Failed to reset password.",
        });
        return;
      }
      setNewUserPassword("");
      setConfirmUserPassword("");
      setUserPwNotice({
        kind: "ok",
        text: `Password reset for "${data.username}". Any existing user session was signed out.`,
      });
    } catch {
      setUserPwNotice({ kind: "err", text: "Network error. Please try again." });
    } finally {
      setResettingUser(false);
    }
  }

  async function handleChangeAdminPassword(e: React.FormEvent) {
    e.preventDefault();
    setAdminPwNotice(null);
    if (newAdminPassword.length < 8) {
      setAdminPwNotice({
        kind: "err",
        text: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setAdminPwNotice({ kind: "err", text: "New passwords do not match." });
      return;
    }

    setChangingAdminPw(true);
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentAdminPassword,
          newPassword: newAdminPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAdminPwNotice({
          kind: "err",
          text: data.error || "Failed to update password.",
        });
        return;
      }
      setCurrentAdminPassword("");
      setNewAdminPassword("");
      setConfirmAdminPassword("");
      setAdminPwNotice({
        kind: "ok",
        text: "Your admin password has been updated.",
      });
    } catch {
      setAdminPwNotice({ kind: "err", text: "Network error. Please try again." });
    } finally {
      setChangingAdminPw(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="animate-fade-in-up">
        <h1 className="text-2xl font-extrabold tracking-tight text-white">
          Settings
        </h1>
        <p className="text-sm font-medium text-zinc-400">
          Update future prices and costs, or reset passwords.{" "}
          <strong className="text-zinc-200">
            Old days keep the exact figures they were saved with.
          </strong>
        </p>
      </div>

      {/* Lobby Types Pricing & Costs */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-zinc-200">
          Lobby prices, PP &amp; maintenance
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          {lobbyTypes.map((lt) => {
            const draft = drafts[lt.id];
            const priceNum = Number.parseInt(draft.defaultPrice, 10) || 0;
            const ppNum = Number.parseInt(draft.ppCost, 10) || 0;
            const maintNum = Number.parseInt(draft.maintenanceCost, 10) || 0;
            const totalCost = ppNum + maintNum;
            const breakEven = calculateBreakEvenSlots(ppNum, maintNum, priceNum);
            const notice = typeNotice?.id === lt.id ? typeNotice : null;

            return (
              <div
                key={lt.id}
                className={`card-lift glass-card animate-fade-in-up flex flex-col rounded-3xl border border-t-4 p-5 shadow-xl shadow-black/50 ${
                  lt.code === "2K"
                    ? "border-t-fuchsia-500"
                    : lt.code === "1K"
                    ? "border-t-indigo-500"
                    : "border-t-zinc-500"
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <LobbyTypeBadge typeName={lt.name} />
                  <span className="text-xs font-medium tabular-nums text-zinc-400">
                    Total cost:{" "}
                    <strong className="text-zinc-200">
                      {formatRupees(totalCost, { withSymbol: true })}
                    </strong>
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`price-${lt.id}`}
                      className="mb-1 block text-xs font-semibold text-zinc-400"
                    >
                      Default price per slot (Rs)
                    </label>
                    <input
                      id={`price-${lt.id}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={draft.defaultPrice}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [lt.id]: { ...prev[lt.id], defaultPrice: e.target.value },
                        }))
                      }
                      className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`pp-${lt.id}`}
                      className="mb-1 block text-xs font-semibold text-zinc-400"
                    >
                      PP cost (Rs)
                    </label>
                    <input
                      id={`pp-${lt.id}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={draft.ppCost}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [lt.id]: { ...prev[lt.id], ppCost: e.target.value },
                        }))
                      }
                      className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`maint-${lt.id}`}
                      className="mb-1 block text-xs font-semibold text-zinc-400"
                    >
                      Maintenance cost (Rs)
                    </label>
                    <input
                      id={`maint-${lt.id}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={draft.maintenanceCost}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [lt.id]: {
                            ...prev[lt.id],
                            maintenanceCost: e.target.value,
                          },
                        }))
                      }
                      className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 rounded-xl border border-white/[0.06] bg-black/40 px-3 py-2.5 text-xs text-zinc-400">
                  <div className="flex items-center justify-between">
                    <span>Break-even at ₹{priceNum}</span>
                    <strong className="tabular-nums text-white">
                      {breakEven} / 20 slots
                    </strong>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      style={{
                        width: `${Math.min(100, Math.round((breakEven / 20) * 100))}%`,
                      }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        breakEven > 20 ? "bg-rose-500" : "bg-indigo-400"
                      }`}
                    />
                  </div>
                </div>

                {notice && (
                  <div
                    className={`mt-3 flex items-start gap-1.5 rounded-xl border px-2.5 py-2 text-xs ${
                      notice.kind === "ok"
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
                        : "border-rose-500/35 bg-rose-500/15 text-rose-200"
                    }`}
                  >
                    {notice.kind === "ok" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    )}
                    <span>{notice.text}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={savingId === lt.id}
                  onClick={() => saveLobbyType(lt)}
                  className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:shadow-indigo-400/40 disabled:opacity-60"
                >
                  {savingId === lt.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>{savingId === lt.id ? "Saving…" : `Save ${lt.name}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Password Management */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="glass-card rounded-3xl border p-5 shadow-xl shadow-black/50">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/30">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Reset user password
              </h2>
              <p className="text-xs text-zinc-400">
                Account: <strong className="text-zinc-200">{userUsername ?? "user"}</strong>
              </p>
            </div>
          </div>

          <form onSubmit={handleResetUserPassword} className="space-y-3">
            {userPwNotice && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  userPwNotice.kind === "ok"
                    ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
                    : "border-rose-500/35 bg-rose-500/15 text-rose-200"
                }`}
              >
                {userPwNotice.kind === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                )}
                <span>{userPwNotice.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="new-user-pw"
                className="mb-1 block text-xs font-semibold text-zinc-400"
              >
                New password (min 8 chars)
              </label>
              <input
                id="new-user-pw"
                type="password"
                minLength={8}
                required
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-user-pw"
                className="mb-1 block text-xs font-semibold text-zinc-400"
              >
                Confirm new password
              </label>
              <input
                id="confirm-user-pw"
                type="password"
                minLength={8}
                required
                value={confirmUserPassword}
                onChange={(e) => setConfirmUserPassword(e.target.value)}
                className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={resettingUser}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-bold text-black transition hover:bg-zinc-200 disabled:opacity-60"
            >
              {resettingUser && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Reset User Password</span>
            </button>
          </form>
        </div>

        <div className="glass-card rounded-3xl border p-5 shadow-xl shadow-black/50">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Change admin password
              </h2>
              <p className="text-xs text-zinc-400">
                Update your own login password
              </p>
            </div>
          </div>

          <form onSubmit={handleChangeAdminPassword} className="space-y-3">
            {adminPwNotice && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  adminPwNotice.kind === "ok"
                    ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
                    : "border-rose-500/35 bg-rose-500/15 text-rose-200"
                }`}
              >
                {adminPwNotice.kind === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                )}
                <span>{adminPwNotice.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="current-admin-pw"
                className="mb-1 block text-xs font-semibold text-zinc-400"
              >
                Current password
              </label>
              <input
                id="current-admin-pw"
                type="password"
                required
                value={currentAdminPassword}
                onChange={(e) => setCurrentAdminPassword(e.target.value)}
                className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="new-admin-pw"
                className="mb-1 block text-xs font-semibold text-zinc-400"
              >
                New password (min 8 chars)
              </label>
              <input
                id="new-admin-pw"
                type="password"
                minLength={8}
                required
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-admin-pw"
                className="mb-1 block text-xs font-semibold text-zinc-400"
              >
                Confirm new password
              </label>
              <input
                id="confirm-admin-pw"
                type="password"
                minLength={8}
                required
                value={confirmAdminPassword}
                onChange={(e) => setConfirmAdminPassword(e.target.value)}
                className="dark-input min-h-[42px] w-full rounded-xl border px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={changingAdminPw}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-2 text-sm font-bold text-white transition hover:bg-white/15 disabled:opacity-60"
            >
              {changingAdminPw && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Update Admin Password</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
