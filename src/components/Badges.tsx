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
    ? "text-rose-400"
    : isProfit
    ? "text-emerald-400"
    : "text-zinc-400";

  return (
    <span className={`tabular-nums font-semibold ${colorClass} ${className}`}>
      {formatRupees(amount, { withSymbol })}
    </span>
  );
}

export function LobbyTypeBadge({ typeName }: { typeName: string }) {
  const style =
    typeName === "2K"
      ? "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30"
      : typeName === "1K"
      ? "bg-indigo-500/15 text-indigo-300 border-indigo-400/30"
      : "bg-white/[0.06] text-zinc-300 border-white/15";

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
          cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
          dot: "bg-emerald-400",
          ping: false,
        }
      : status === "REJECTED"
      ? {
          label: "Rejected",
          cls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
          dot: "bg-rose-400",
          ping: false,
        }
      : {
          label: "Pending",
          cls: "bg-amber-500/15 text-amber-300 border-amber-400/35",
          dot: "bg-amber-400",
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
