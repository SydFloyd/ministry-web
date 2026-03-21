"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type CalendarMonthPickerProps = {
  selectedMonth: number;
  selectedYear: number;
  minYear: number;
  maxYear: number;
  compact?: boolean;
};

export function CalendarMonthPicker({
  selectedMonth,
  selectedYear,
  minYear,
  maxYear,
  compact = false,
}: CalendarMonthPickerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [monthValue, setMonthValue] = useState(String(selectedMonth));
  const [yearValue, setYearValue] = useState(String(selectedYear));

  useEffect(() => {
    setMonthValue(String(selectedMonth));
  }, [selectedMonth]);

  useEffect(() => {
    setYearValue(String(selectedYear));
  }, [selectedYear]);

  function navigate(nextMonth: number, nextYear: number) {
    router.replace(`${pathname}?month=${nextMonth}&year=${nextYear}`);
  }

  return (
    <div className={`calendar-picker${compact ? " is-compact" : ""}`}>
      <div className="calendar-picker-field">
        <label className={compact ? "sr-only" : "auth-label"} htmlFor="calendar-month-select">
          Month
        </label>
        <select
          className="auth-input"
          id="calendar-month-select"
          name="month"
          value={monthValue}
          onChange={(event) => {
            const nextMonth = Number.parseInt(event.target.value, 10);
            setMonthValue(event.target.value);
            if (Number.isFinite(nextMonth)) {
              navigate(nextMonth, Number.parseInt(yearValue, 10));
            }
          }}
        >
          {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
            <option key={month} value={month}>
              {new Intl.DateTimeFormat("en-US", { month: "long" }).format(new Date(2024, month - 1, 1))}
            </option>
          ))}
        </select>
      </div>

      <div className="calendar-picker-field">
        <label className={compact ? "sr-only" : "auth-label"} htmlFor="calendar-year-select">
          Year
        </label>
        <select
          className="auth-input"
          id="calendar-year-select"
          name="year"
          value={yearValue}
          onChange={(event) => {
            const nextYear = Number.parseInt(event.target.value, 10);
            setYearValue(event.target.value);
            if (Number.isFinite(nextYear)) {
              navigate(Number.parseInt(monthValue, 10), nextYear);
            }
          }}
        >
          {Array.from({ length: maxYear - minYear + 1 }, (_, index) => minYear + index).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
