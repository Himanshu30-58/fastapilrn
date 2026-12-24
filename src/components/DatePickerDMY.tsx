"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDateDMY, isValidDateString } from "@/lib/dates";

interface DatePickerDMYProps {
  id?: string;
  value: string; // YYYY-MM-DD
  onChange: (nextDate: string) => void;
  max?: string; // YYYY-MM-DD
  today?: string; // YYYY-MM-DD
  className?: string;
  compact?: boolean;
  ariaLabel?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toYMD(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function DatePickerDMY({
  id,
  value,
  onChange,
  max,
  today,
  className = "",
  compact = false,
  ariaLabel = "Select date (DD/MM/YY)",
}: DatePickerDMYProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const parsed = useMemo(() => {
    if (isValidDateString(value)) {
      const [y, m, d] = value.split("-").map(Number);
      return { year: y, month: m - 1, day: d };
    }
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
    };
  }, [value]);

  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  useEffect(() => {
    if (open) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [open, parsed.year, parsed.month]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(viewYear, viewMonth + 1, 0)
    ).getUTCDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const nextMonthDisabled = useMemo(() => {
    if (!max || !isValidDateString(max)) return false;
    const [my, mm] = max.split("-").map(Number);
    return viewYear > my || (viewYear === my && viewMonth >= mm - 1);
  }, [max, viewYear, viewMonth]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-zinc-900/90 text-zinc-100 transition-all duration-200 hover:border-indigo-400/60 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
          compact ? "min-h-[42px] px-3 py-2 text-sm" : "min-h-[48px] px-3.5 py-2.5 text-base"
        } ${
          open
            ? "border-indigo-400/80 ring-2 ring-indigo-500/25"
            : "border-white/15"
        }`}
      >
        <span className="flex items-center gap-2 font-semibold tabular-nums tracking-wide">
          <CalendarDays className="h-4 w-4 shrink-0 text-indigo-400" />
          <span>{formatDateDMY(value)}</span>
        </span>
        <span className="rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          dd/mm/yy
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="animate-pop-in absolute right-0 top-[calc(100%+8px)] z-50 w-[292px] rounded-2xl border border-white/15 bg-[#0e0e16]/95 p-3.5 shadow-2xl shadow-black/90 backdrop-blur-xl sm:left-0 sm:right-auto"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-white">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              disabled={nextMonthDisabled}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-25 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="py-1">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <span key={`empty-${idx}`} />;
              }
              const cellDate = toYMD(viewYear, viewMonth, day);
              const isSelected = cellDate === value;
              const isToday = Boolean(today && cellDate === today);
              const isDisabled = Boolean(max && cellDate > max);

              return (
                <button
                  key={cellDate}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(cellDate);
                    setOpen(false);
                  }}
                  className={`flex h-9 w-full items-center justify-center rounded-xl text-xs font-semibold tabular-nums transition-all duration-150 ${
                    isSelected
                      ? "scale-105 bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/40"
                      : isToday
                      ? "border border-indigo-400/50 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25"
                      : isDisabled
                      ? "cursor-not-allowed text-zinc-700"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white active:scale-95"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {today && (
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
              <span className="text-zinc-500">
                Selected:{" "}
                <strong className="tabular-nums text-zinc-200">
                  {formatDateDMY(value)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  onChange(today);
                  setOpen(false);
                }}
                className="rounded-lg bg-indigo-500/20 px-2.5 py-1 font-semibold text-indigo-300 transition hover:bg-indigo-500/30"
              >
                Today
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
