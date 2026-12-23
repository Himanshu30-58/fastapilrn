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
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white text-slate-900 shadow-sm transition-all duration-200 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
          compact ? "min-h-[42px] px-3 py-2 text-sm" : "min-h-[48px] px-3.5 py-2.5 text-base"
        } ${open ? "border-indigo-500 ring-2 ring-indigo-500/20" : "border-slate-200"}`}
      >
        <span className="flex items-center gap-2 font-semibold tabular-nums tracking-wide">
          <CalendarDays className="h-4 w-4 shrink-0 text-indigo-600" />
          <span>{formatDateDMY(value)}</span>
        </span>
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          dd/mm/yy
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="animate-pop-in absolute right-0 top-[calc(100%+8px)] z-50 w-[292px] rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl sm:left-0 sm:right-auto"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-slate-900">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              disabled={nextMonthDisabled}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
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
                      ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30 scale-105"
                      : isToday
                      ? "border border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                      : isDisabled
                      ? "cursor-not-allowed text-slate-300"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {today && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <span className="text-slate-400">
                Selected:{" "}
                <strong className="tabular-nums text-slate-700">
                  {formatDateDMY(value)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  onChange(today);
                  setOpen(false);
                }}
                className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 transition hover:bg-indigo-100"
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
