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
      ? "bg-gradient-to-r from-fuchsia-500/15 to-purple-500/15 text-purple-800 border-purple-200/80"
      : typeName === "1K"
      ? "bg-gradient-to-r from-indigo-500/15 to-blue-500/15 text-indigo-800 border-indigo-200/80"
      : "bg-slate-100 text-slate-700 border-slate-200/90";

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold tracking-wide ${style}`}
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
      ? {
          label: "Done",
          cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
          dot: "bg-emerald-500",
          ping: false,
        }
      : status === "REJECTED"
      ? {
          label: "Rejected",
          cls: "bg-red-50 text-red-700 border-red-200",
          dot: "bg-red-500",
          ping: false,
        }
      : {
          label: "Pending",
          cls: "bg-amber-50 text-amber-800 border-amber-200",
          dot: "bg-amber-500",
          ping: true,
        };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.cls}`}
    >
      <span className="relative flex h-2 w-2">
        {config.ping && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${config.dot}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${config.dot}`} />
      </span>
      {config.label}
    </span>
  );
}
