import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { computeBudgetStatuses } from '../../utils/financeCalculations';
import { formatMonthFR, formatPercent, formatXAF, getCurrentMonthISO } from '../../utils/formatters';

export const BudgetsView: React.FC = () => {
  const { dataset, saveBudget, deleteBudget } = useFinance();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [categoryId, setCategoryId] = useState('cat-nourriture');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [alertThresholdPercent, setAlertThresholdPercent] = useState('80');

  const statuses = useMemo(
    () => computeBudgetStatuses(dataset.budgets, dataset.expenses, dataset.categories, selectedMonth),
    [dataset.budgets, dataset.expenses, dataset.categories, selectedMonth]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveBudget({
      categoryId,
      monthlyLimit: Number(monthlyLimit),
      alertThresholdPercent: Number(alertThresholdPercent) || 80,
    });
    if (ok) {
      setMonthlyLimit('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Create / Update Budget Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Définir un budget mensuel par catégorie
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Recevez une alerte automatique lorsque vos dépenses approchent, atteignent ou dépassent votre plafond.
            </p>
          </div>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Catégorie
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {dataset.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Plafond mensuel (XAF) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              placeholder="Ex : 35000"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Seuil d’alerte (%)
            </label>
            <input
              type="number"
              min="50"
              max="99"
              value={alertThresholdPercent}
              onChange={(e) => setAlertThresholdPercent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-4">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Enregistrer / Mettre à jour ce budget
            </button>
          </div>
        </form>
      </div>

      {/* Budgets List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white capitalize">
          Suivi pour {formatMonthFR(selectedMonth)}
        </h3>

        {statuses.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Aucun budget défini pour l’instant. Ajoutez des limites par catégorie ci-dessus.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {statuses.map((st) => {
              const barColor =
                st.status === 'exceeded'
                  ? 'bg-rose-500'
                  : st.status === 'reached' || st.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';

              return (
                <div
                  key={st.budget.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {st.category?.name ?? 'Catégorie'}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        Dépensé : {formatXAF(st.spent)} / {formatXAF(st.budget.monthlyLimit)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteBudget(st.budget.id)}
                      aria-label="Supprimer le budget"
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, Math.round(st.percentUsed))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {formatPercent(st.percentUsed)} utilisé
                    </span>
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        st.remaining < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {st.remaining >= 0
                        ? `Reste : ${formatXAF(st.remaining)}`
                        : `Dépassement : ${formatXAF(Math.abs(st.remaining))}`}
                    </span>
                  </div>

                  {st.status !== 'ok' ? (
                    <div
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                        st.status === 'exceeded'
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {st.status === 'exceeded'
                          ? 'Budget dépassé ce mois-ci'
                          : st.status === 'reached'
                          ? 'Limite atteinte à 100 %'
                          : `Vous approchez de la limite (seuil ${st.budget.alertThresholdPercent} %)`}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Budget maîtrisé</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
