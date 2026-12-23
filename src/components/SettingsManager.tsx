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
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="text-sm font-medium text-slate-500">
          Update future prices and costs, or reset passwords.{" "}
          <strong className="text-slate-700">
            Old days keep the exact figures they were saved with.
          </strong>
        </p>
      </div>

      {/* Lobby Types Pricing & Costs */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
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
                className={`card-lift glass-card animate-fade-in-up flex flex-col rounded-3xl border border-white/80 p-5 shadow-sm ${
                  lt.code === "2K"
                    ? "border-t-4 border-t-purple-500"
                    : lt.code === "1K"
                    ? "border-t-4 border-t-indigo-500"
                    : "border-t-4 border-t-slate-400"
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <LobbyTypeBadge typeName={lt.name} />
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    Total cost: {formatRupees(totalCost, { withSymbol: true })}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`price-${lt.id}`}
                      className="mb-1 block text-xs font-semibold text-slate-600"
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
                      className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`pp-${lt.id}`}
                      className="mb-1 block text-xs font-semibold text-slate-600"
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
                      className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`maint-${lt.id}`}
                      className="mb-1 block text-xs font-semibold text-slate-600"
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
                      className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50/90 px-3 py-2.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Break-even at ₹{priceNum}</span>
                    <strong className="tabular-nums text-slate-900">
                      {breakEven} / 20 slots
                    </strong>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      style={{
                        width: `${Math.min(100, Math.round((breakEven / 20) * 100))}%`,
                      }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        breakEven > 20 ? "bg-red-500" : "bg-indigo-500"
                      }`}
                    />
                  </div>
                </div>

                {notice && (
                  <div
                    className={`mt-3 flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-xs ${
                      notice.kind === "ok"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {notice.kind === "ok" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{notice.text}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={savingId === lt.id}
                  onClick={() => saveLobbyType(lt)}
                  className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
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
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Reset user password
              </h2>
              <p className="text-xs text-slate-500">
                Account: <strong>{userUsername ?? "user"}</strong>
              </p>
            </div>
          </div>

          <form onSubmit={handleResetUserPassword} className="space-y-3">
            {userPwNotice && (
              <div
                className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                  userPwNotice.kind === "ok"
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {userPwNotice.kind === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{userPwNotice.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="new-user-pw"
                className="mb-1 block text-xs font-semibold text-slate-600"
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
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-user-pw"
                className="mb-1 block text-xs font-semibold text-slate-600"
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
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={resettingUser}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {resettingUser && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Reset User Password</span>
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Change admin password
              </h2>
              <p className="text-xs text-slate-500">
                Update your own login password
              </p>
            </div>
          </div>

          <form onSubmit={handleChangeAdminPassword} className="space-y-3">
            {adminPwNotice && (
              <div
                className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                  adminPwNotice.kind === "ok"
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {adminPwNotice.kind === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{adminPwNotice.text}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="current-admin-pw"
                className="mb-1 block text-xs font-semibold text-slate-600"
              >
                Current password
              </label>
              <input
                id="current-admin-pw"
                type="password"
                required
                value={currentAdminPassword}
                onChange={(e) => setCurrentAdminPassword(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="new-admin-pw"
                className="mb-1 block text-xs font-semibold text-slate-600"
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
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-admin-pw"
                className="mb-1 block text-xs font-semibold text-slate-600"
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
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={changingAdminPw}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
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
