import React, { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { exportTransactionsCSV, generateFinancialReportPDF } from '../../utils/exportUtils';
import {
  computeCategoryBreakdown,
  computeMonthlySeries,
  computePeriodSummary,
  getPeriodDateRange,
} from '../../utils/financeCalculations';
import { formatPercent, formatXAF } from '../../utils/formatters';
import { CategoryDonutChart, MonthlyBarChart } from '../charts/SvgCharts';

type HorizonOption = { id: string; label: string; months: number };

const HORIZONS: HorizonOption[] = [
  { id: '1m', label: '1 mois', months: 1 },
  { id: '6m', label: '6 mois', months: 6 },
  { id: '1y', label: '1 an', months: 12 },
  { id: '5y', label: '5 ans', months: 60 },
  { id: '10y', label: '10 ans', months: 120 },
];

export const AnalyticsView: React.FC = () => {
  const { dataset, notify } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  const now = new Date();
  const [horizon, setHorizon] = useState<string>('1y');
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [compareYearA, setCompareYearA] = useState(now.getFullYear() - 1);
  const [compareYearB, setCompareYearB] = useState(now.getFullYear());

  const horizonMonths = HORIZONS.find((h) => h.id === horizon)?.months ?? 12;

  const series = useMemo(() => {
    const raw = computeMonthlySeries(dataset, horizonMonths);
    // For 5y / 10y aggregate yearly so chart remains crystal clear
    if (horizonMonths >= 60) {
      const byYear = new Map<string, { label: string; income: number; expense: number; saved: number }>();
      for (const m of raw) {
        const y = m.month.slice(0, 4);
        const cur = byYear.get(y) ?? { label: y, income: 0, expense: 0, saved: 0 };
        cur.income += m.income;
        cur.expense += m.expense;
        cur.saved += m.saved;
        byYear.set(y, cur);
      }
      return Array.from(byYear.values());
    }
    return raw;
  }, [dataset, horizonMonths]);

  // Cumulative savings growth over horizon
  const cumulativeSavings = useMemo(() => {
    let running = 0;
    return series.map((s) => {
      running += s.saved;
      return { label: s.label, expense: s.expense, income: running, saved: running };
    });
  }, [series]);

  // Annual summary for selectedYear
  const annualRange = useMemo(
    () => getPeriodDateRange('year', `${selectedYear}-01-01`),
    [selectedYear]
  );
  const annualSummary = useMemo(() => computePeriodSummary(dataset, annualRange), [dataset, annualRange]);
  const annualExpenses = useMemo(
    () => dataset.expenses.filter((e) => e.date >= annualRange.start && e.date <= annualRange.end),
    [dataset.expenses, annualRange]
  );
  const annualBreakdown = useMemo(
    () => computeCategoryBreakdown(annualExpenses, dataset.categories),
    [annualExpenses, dataset.categories]
  );

  // Two-year comparison
  const yearASummary = useMemo(
    () => computePeriodSummary(dataset, getPeriodDateRange('year', `${compareYearA}-01-01`)),
    [dataset, compareYearA]
  );
  const yearBSummary = useMemo(
    () => computePeriodSummary(dataset, getPeriodDateRange('year', `${compareYearB}-01-01`)),
    [dataset, compareYearB]
  );

  const handleExportCSV = () => {
    exportTransactionsCSV(dataset);
    notify('Export CSV téléchargé.');
  };

  const handleExportPDF = (mode: 'monthly' | 'annual') => {
    generateFinancialReportPDF(dataset, mode, selectedYear, selectedMonth);
    notify(`Rapport PDF ${mode === 'monthly' ? 'mensuel' : 'annuel'} généré.`);
  };

  return (
    <div className="space-y-6">
      {/* Horizon & Export Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
          {HORIZONS.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setHorizon(h.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                horizon === h.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportPDF('monthly')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Bilan mensuel PDF
          </button>
          <button
            type="button"
            onClick={() => handleExportPDF('annual')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-700 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Bilan annuel PDF
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Revenus et dépenses ({HORIZONS.find((h) => h.id === horizon)?.label})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparaison des flux réels enregistrés
          </p>
          <MonthlyBarChart data={series} hideSensitive={hide} showIncome showSaved={false} />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Patrimoine épargné cumulé
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Progression de l’épargne transférée sur la période
          </p>
          <MonthlyBarChart
            data={cumulativeSavings}
            hideSensitive={hide}
            showIncome={false}
            showSaved
          />
        </div>
      </div>

      {/* Annual Report & Category Ranking */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Bilan annuel complet — {selectedYear}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Synthèse annuelle automatique de vos finances et classement des catégories les plus coûteuses.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              aria-label="Mois du rapport"
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>
                  {new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(2026, m - 1, 1))}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
              aria-label="Année du bilan"
            >
              {Array.from({ length: 11 }, (_, idx) => now.getFullYear() - 5 + idx).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-4">
            <span className="text-xs text-slate-500">Revenus annuels</span>
            <p className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
              {formatXAF(annualSummary.totalIncome, hide)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-4">
            <span className="text-xs text-slate-500">Dépenses annuelles</span>
            <p className="text-lg font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
              {formatXAF(annualSummary.totalExpenses, false)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-4">
            <span className="text-xs text-slate-500">Total épargné</span>
            <p className="text-lg font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400 mt-1">
              {formatXAF(annualSummary.totalSaved, hide)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-4">
            <span className="text-xs text-slate-500">Taux d’épargne</span>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {formatPercent(annualSummary.savingsRate)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Répartition annuelle par catégorie
            </h3>
            <CategoryDonutChart
              items={annualBreakdown.map((b) => ({
                name: b.category.name,
                color: b.category.color,
                value: b.total,
                percentage: b.percentage,
              }))}
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Comparaison entre deux années
            </h3>
            <div className="flex items-center gap-3 mb-4">
              <select
                value={compareYearA}
                onChange={(e) => setCompareYearA(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
              >
                {Array.from({ length: 11 }, (_, idx) => now.getFullYear() - 8 + idx).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-400">vs</span>
              <select
                value={compareYearB}
                onChange={(e) => setCompareYearB(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
              >
                {Array.from({ length: 11 }, (_, idx) => now.getFullYear() - 8 + idx).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="font-sans text-slate-500">Revenus ({compareYearA} vs {compareYearB})</span>
                <span>
                  {formatXAF(yearASummary.totalIncome, hide)} / {formatXAF(yearBSummary.totalIncome, hide)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="font-sans text-slate-500">Dépenses ({compareYearA} vs {compareYearB})</span>
                <span>
                  {formatXAF(yearASummary.totalExpenses)} / {formatXAF(yearBSummary.totalExpenses)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="font-sans text-slate-500">Épargne ({compareYearA} vs {compareYearB})</span>
                <span>
                  {formatXAF(yearASummary.totalSaved, hide)} / {formatXAF(yearBSummary.totalSaved, hide)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
