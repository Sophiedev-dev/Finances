import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { addExact } from '../../utils/financeCalculations';
import { formatDateFR, formatXAF } from '../../utils/formatters';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export const CalendarView: React.FC = () => {
  const { dataset } = useFinance();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-11
  const [selectedDate, setSelectedDate] = useState<string>(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  );
  const [compareDate, setCompareDate] = useState<string>('');
  const [onlyZeroDays, setOnlyZeroDays] = useState(false);

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dailyMap = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const exp of dataset.expenses) {
      if (!exp.date.startsWith(monthKey)) continue;
      const cur = map.get(exp.date) ?? { total: 0, count: 0 };
      map.set(exp.date, {
        total: addExact(cur.total, exp.amount),
        count: cur.count + 1,
      });
    }
    return map;
  }, [dataset.expenses, monthKey]);

  const maxDailySpend = useMemo(() => {
    let max = 0;
    dailyMap.forEach((v) => {
      if (v.total > max) max = v.total;
    });
    return max;
  }, [dailyMap]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay(); // 0 Sun .. 6 Sat
    const mondayOffset = firstDay === 0 ? 6 : firstDay - 1;
    const cells: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < mondayOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        iso: `${monthKey}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [year, month, daysInMonth, monthKey]);

  // Weekly breakdown within selected month
  const weeklySummary = useMemo(() => {
    const weeks = [0, 0, 0, 0, 0];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
      const info = dailyMap.get(iso);
      if (info) {
        const weekIdx = Math.min(4, Math.floor((d - 1) / 7));
        weeks[weekIdx] = addExact(weeks[weekIdx], info.total);
      }
    }
    return weeks;
  }, [dailyMap, daysInMonth, monthKey]);

  const zeroExpenseDays = useMemo(() => {
    const list: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
      if (!dailyMap.has(iso)) list.push(iso);
    }
    return list;
  }, [dailyMap, daysInMonth, monthKey]);

  const selectedExpenses = useMemo(
    () => dataset.expenses.filter((e) => e.date === selectedDate),
    [dataset.expenses, selectedDate]
  );

  const compareExpenses = useMemo(
    () => (compareDate ? dataset.expenses.filter((e) => e.date === compareDate) : []),
    [dataset.expenses, compareDate]
  );

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const monthLabel = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(
    new Date(year, month, 1)
  );

  const selectedTotal = selectedExpenses.reduce((s, e) => addExact(s, e.amount), 0);
  const compareTotal = compareExpenses.reduce((s, e) => addExact(s, e.amount), 0);

  return (
    <div className="space-y-6">
      {/* Navigation & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Mois précédent"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-base font-semibold capitalize text-slate-900 dark:text-white min-w-36 text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Mois suivant"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="ml-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
          >
            {Array.from({ length: 12 }, (_, idx) => now.getFullYear() - 5 + idx).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setOnlyZeroDays((v) => !v)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              onlyZeroDays
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Journées sans dépenses ({zeroExpenseDays.length})
          </button>
        </div>
      </div>

      {/* Calendar Grid + Day Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            {WEEKDAYS.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarCells.map((cell, i) => {
              if (!cell) return <div key={`empty-${i}`} className="h-20 sm:h-24" />;
              const info = dailyMap.get(cell.iso);
              const isSelected = selectedDate === cell.iso;
              const isCompare = compareDate === cell.iso;
              const ratio = maxDailySpend > 0 && info ? info.total / maxDailySpend : 0;
              const dimmed = onlyZeroDays && !!info;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-20 sm:h-24 rounded-lg border p-2 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
                      : isCompare
                      ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  } ${dimmed ? 'opacity-30' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {cell.day}
                    </span>
                    {info && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        {info.count} op.
                      </span>
                    )}
                  </div>

                  {info ? (
                    <div className="w-full space-y-1">
                      <div className="text-[11px] font-mono tabular-nums font-medium text-rose-600 dark:text-rose-400 truncate">
                        {new Intl.NumberFormat('fr-FR').format(info.total)}
                      </div>
                      <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            ratio > 0.7 ? 'bg-rose-500' : ratio > 0.35 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(15, Math.round(ratio * 100))}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">0 XAF</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Weekly summary strip */}
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Récapitulatif hebdomadaire du mois
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {weeklySummary.map((tot, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-2.5"
                >
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Semaine {idx + 1}</div>
                  <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                    {formatXAF(tot)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Day Details + Day Comparison */}
        <div className="xl:col-span-4 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatDateFR(selectedDate)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedExpenses.length} transaction(s)
                </p>
              </div>
              <span className="text-sm font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                {formatXAF(selectedTotal)}
              </span>
            </div>

            {selectedExpenses.length === 0 ? (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 py-3">
                Journée sans aucune dépense enregistrée.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                {selectedExpenses.map((exp) => {
                  const cat = dataset.categories.find((c) => c.id === exp.categoryId);
                  return (
                    <div key={exp.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {exp.description}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 truncate">
                          {cat?.name ?? 'Catégorie'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
                        {formatXAF(exp.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compare two days */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Comparer avec une autre journée
            </h3>
            <input
              type="date"
              value={compareDate}
              onChange={(e) => setCompareDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            {compareDate && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">{formatDateFR(selectedDate)}</span>
                  <span className="font-mono tabular-nums font-semibold">{formatXAF(selectedTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{formatDateFR(compareDate)}</span>
                  <span className="font-mono tabular-nums font-semibold">{formatXAF(compareTotal)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-100 dark:border-slate-800 font-semibold">
                  <span>Écart</span>
                  <span
                    className={`font-mono tabular-nums ${
                      selectedTotal - compareTotal > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {selectedTotal - compareTotal >= 0 ? '+' : ''}
                    {formatXAF(selectedTotal - compareTotal)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
