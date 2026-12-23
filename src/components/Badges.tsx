import { formatRupees } from "@/lib/profit";

interface ProfitTextProps {
  amount: number;
  withSymbol?: boolean;
  className?: string;
}

export function ProfitText({
  amount,
  withSymbol = true,
  className = "",
}: ProfitTextProps) {
  const isLoss = amount < 0;
  const isProfit = amount > 0;
  const colorClass = isLoss
    ? "text-red-600"
    : isProfit
    ? "text-emerald-700"
    : "text-slate-600";

  return (
    <span className={`tabular-nums font-semibold ${colorClass} ${className}`}>
      {formatRupees(amount, { withSymbol })}
    </span>
  );
}

export function LobbyTypeBadge({ typeName }: { typeName: string }) {
  const style =
    typeName === "2K"
      ? "bg-purple-100 text-purple-800 border-purple-200"
      : typeName === "1K"
      ? "bg-indigo-100 text-indigo-800 border-indigo-200"
      : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${style}`}
    >
      {typeName}
    </span>
  );
}

export function RemarkStatusBadge({
  status,
}: {
  status: "PENDING" | "DONE" | "REJECTED";
}) {
  const config =
    status === "DONE"
      ? { label: "Done", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
      : status === "REJECTED"
      ? { label: "Rejected", cls: "bg-red-50 text-red-700 border-red-200" }
      : { label: "Pending", cls: "bg-amber-50 text-amber-800 border-amber-200" };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.cls}`}
    >
      {config.label}
    </span>
  );
}
