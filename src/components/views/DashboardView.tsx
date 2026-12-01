import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  PiggyBank,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { NavSection, PeriodPreset } from '../../types/finance';
import {
  computeAccountBalances,
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeMonthEndForecast,
  computeMonthlySeries,
  computePeriodSummary,
  getPeriodDateRange,
  isDateInRange,
} from '../../utils/financeCalculations';
import { formatDateFR, formatPercent, formatXAF, getCurrentMonthISO, getTodayISO } from '../../utils/formatters';
import { CategoryDonutChart, MonthlyBarChart } from '../charts/SvgCharts';

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
}

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'day', label: 'Jour' },
  { id: 'week', label: 'Semaine' },
  { id: 'month', label: 'Mois' },
  { id: 'quarter', label: 'Trimestre' },
  { id: 'year', label: 'Année' },
  { id: 'custom', label: 'Personnalisée' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { dataset, togglePrivacy } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState<string>(getTodayISO().slice(0, 8) + '01');
  const [customEnd, setCustomEnd] = useState<string>(getTodayISO());

  const range = useMemo(
    () => getPeriodDateRange(preset, getTodayISO(), customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const summary = useMemo(() => computePeriodSummary(dataset, range), [dataset, range]);

  const periodExpenses = useMemo(
    () => dataset.expenses.filter((e) => isDateInRange(e.date, range)),
    [dataset.expenses, range]
  );

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(periodExpenses, dataset.categories),
    [periodExpenses, dataset.categories]
  );

  const monthlySeries = useMemo(() => computeMonthlySeries(dataset, 6), [dataset]);

  const forecast = useMemo(() => computeMonthEndForecast(dataset), [dataset]);

  const budgetAlerts = useMemo(
    () =>
      computeBudgetStatuses(dataset.budgets, dataset.expenses, dataset.categories, getCurrentMonthISO()).filter(
        (b) => b.status !== 'ok'
      ),
    [dataset.budgets, dataset.expenses, dataset.categories]
  );

  const netWorth = useMemo(
    () =>
      computeAccountBalances(
        dataset.accounts,
        dataset.incomes,
        dataset.expenses,
        dataset.savingsOperations,
        dataset.transfers
      ),
    [dataset]
  );

  const displayedSalary =
    summary.salaryIncome > 0 ? summary.salaryIncome : dataset.settings.monthlySalaryReference;

  return (
    <div className="space-y-6">
      {/* Toolbar: Period filters & Quick actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                preset === p.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {preset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
              />
              <span className="text-slate-400">au</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          <button
            type="button"
            onClick={togglePrivacy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hide ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {hide ? 'Afficher les montants' : 'Masquer les montants'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter une dépense
          </button>
        </div>
      </div>

      {/* Period Context Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Période affichée : <strong className="text-slate-800 dark:text-slate-200 capitalize">{range.label}</strong>
        </span>
        <span>
          Données réelles enregistrées ({summary.expenseCount} dépense(s) · {summary.incomeCount} revenu(s))
        </span>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{preset === 'month' ? 'Salaire & revenus du mois' : 'Revenus de la période'}</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatXAF(summary.totalIncome, hide)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Salaire réf. : {formatXAF(displayedSalary, hide)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Dépenses de consommation</span>
            <ArrowDownRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {formatXAF(summary.totalExpenses, false)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hors transferts internes et épargne
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Épargne effectuée</span>
            <PiggyBank className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {formatXAF(summary.totalSaved, hide)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Taux d’épargne : {formatPercent(summary.savingsRate)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Solde disponible</span>
            <Wallet className="w-4 h-4 text-slate-600 dark:text-slate-300" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              summary.availableBalance >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatXAF(summary.availableBalance, hide)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Patrimoine comptes : {formatXAF(netWorth.totalNetWorth, hide)}
          </p>
        </div>
      </div>

      {/* Empty State Prompt if brand new */}
      {dataset.expenses.length === 0 && dataset.incomes.length === 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Commencez votre suivi financier en XAF
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Toutes vos données sont stockées localement dans votre navigateur (IndexedDB). Enregistrez votre salaire, vos comptes et vos premières dépenses.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('incomes')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Enregistrer mon salaire
            </button>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
            >
              Saisir une dépense
            </button>
          </div>
        </div>
      )}

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Évolution sur 6 mois
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Revenus, dépenses réelles et épargne transférée
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Voir 1 à 10 ans
            </button>
          </div>
          <MonthlyBarChart data={monthlySeries} hideSensitive={hide} showIncome showSaved />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Dépenses par catégorie
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{range.label}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Détails
            </button>
          </div>
          <CategoryDonutChart
            items={categoryBreakdown.map((c) => ({
              name: c.category.name,
              color: c.category.color,
              value: c.total,
              percentage: c.percentage,
            }))}
          />
        </div>
      </div>

      {/* Forecasts (clearly labeled as Estimation) + Budget Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Prévision de fin de mois
              </h2>
            </div>
            <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
              Estimation indicative
            </span>
          </div>

          {!forecast.hasEnoughData ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ajoutez des dépenses ou revenus ce mois-ci pour activer l’estimation de fin de mois.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-slate-600 dark:text-slate-300">
                Basé sur vos {forecast.daysElapsed} jour(s) écoulés sur {forecast.totalDaysInMonth} jours :
                au rythme actuel, vos dépenses supplémentaires estimées sont de{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {formatXAF(forecast.projectedAdditionalExpenses, false)}
                </strong>
                .
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Total estimé fin de mois</span>
                  <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {formatXAF(forecast.projectedTotalExpenses, false)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Reste estimé</span>
                  <p
                    className={`font-mono tabular-nums font-semibold ${
                      forecast.projectedRemainingBalance >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatXAF(forecast.projectedRemainingBalance, hide)}
                  </p>
                </div>
              </div>

              {forecast.budgetsAtRisk.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-amber-700 dark:text-amber-400">
                  Budgets à risque de dépassement :{' '}
                  {forecast.budgetsAtRisk.map((b) => b.categoryName).join(', ')}.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Alertes budgets & dernières dépenses
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Gérer les budgets
            </button>
          </div>

          {budgetAlerts.length > 0 && (
            <div className="mb-4 space-y-2">
              {budgetAlerts.map((b) => (
                <div
                  key={b.budget.id}
                  className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {b.category?.name ?? 'Catégorie'}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      b.status === 'exceeded'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {b.status === 'exceeded'
                      ? `Dépassé (${Math.round(b.percentUsed)} %)`
                      : b.status === 'reached'
                      ? 'Limite atteinte (100 %)'
                      : `Proche limite (${Math.round(b.percentUsed)} %)`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {dataset.expenses.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Aucune dépense enregistrée pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dataset.expenses.slice(0, 5).map((exp) => {
                const cat = dataset.categories.find((c) => c.id === exp.categoryId);
                return (
                  <div key={exp.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {exp.description}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {cat?.name ?? 'Catégorie'} · {formatDateFR(exp.date)}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                      -{formatXAF(exp.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
