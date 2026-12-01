import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  AdvisorInsight,
  addExact,
  computeAdvisorInsights,
  computeCategoryBreakdown,
} from '../../utils/financeCalculations';
import { formatXAF, getCurrentMonthISO } from '../../utils/formatters';

export const AdvisorView: React.FC = () => {
  const { dataset, saveBudget } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;
  const [topicFilter, setTopicFilter] = useState<'all' | AdvisorInsight['topic']>('all');

  const insights = useMemo(() => computeAdvisorInsights(dataset, hide), [dataset, hide]);

  const filteredInsights = useMemo(
    () => (topicFilter === 'all' ? insights : insights.filter((i) => i.topic === topicFilter)),
    [insights, topicFilter]
  );

  // Realistic monthly budget suggestions based on last 3 months actual averages
  const suggestedBudgets = useMemo(() => {
    const now = new Date();
    const recentMonths = [0, 1, 2].map((offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    const relevantExpenses = dataset.expenses.filter((e) =>
      recentMonths.some((m) => e.date.startsWith(m))
    );
    if (relevantExpenses.length === 0) return [];

    const activeMonthsCount = Math.max(
      1,
      new Set(relevantExpenses.map((e) => e.date.slice(0, 7))).size
    );

    const breakdown = computeCategoryBreakdown(relevantExpenses, dataset.categories);
    return breakdown.slice(0, 5).map((item) => {
      const monthlyAvg = Math.round(item.total / activeMonthsCount);
      const recommendedLimit = Math.round((monthlyAvg * 0.9) / 100) * 100 || monthlyAvg;
      const existingBudget = dataset.budgets.find((b) => b.categoryId === item.category.id);
      return {
        category: item.category,
        monthlyAvg,
        recommendedLimit,
        hasBudget: !!existingBudget,
      };
    });
  }, [dataset.expenses, dataset.categories, dataset.budgets]);

  // Salary allocation guide based on real current month income
  const currentMonth = getCurrentMonthISO();
  const currentMonthIncome = useMemo(() => {
    const sum = dataset.incomes
      .filter((i) => i.date.startsWith(currentMonth))
      .reduce((s, i) => addExact(s, i.amount), 0);
    return sum > 0 ? sum : dataset.settings.monthlySalaryReference;
  }, [dataset.incomes, dataset.settings.monthlySalaryReference, currentMonth]);

  return (
    <div className="space-y-6">
      {/* Header Explanation */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Conseiller financier personnel (Analyse locale sécurisée)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tous les conseils ci-dessous sont calculés localement dans votre navigateur à partir de vos véritables transactions en XAF. Aucune donnée n’est envoyée à un serveur externe.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
          {(
            [
              { id: 'all', label: 'Tout' },
              { id: 'expenses', label: 'Dépenses' },
              { id: 'budgets', label: 'Budgets' },
              { id: 'savings', label: 'Épargne' },
              { id: 'allocation', label: 'Répartition' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTopicFilter(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                topicFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Personalized Insights List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredInsights.map((insight) => {
          const Icon =
            insight.severity === 'alert' || insight.severity === 'warning'
              ? AlertTriangle
              : insight.severity === 'success'
              ? CheckCircle2
              : Info;
          const colorClass =
            insight.severity === 'alert'
              ? 'text-rose-600 dark:text-rose-400'
              : insight.severity === 'warning'
              ? 'text-amber-600 dark:text-amber-400'
              : insight.severity === 'success'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-sky-600 dark:text-sky-400';

          return (
            <div
              key={insight.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
            >
              <div className="flex items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${colorClass}`} />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{insight.title}</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{insight.message}</p>
            </div>
          );
        })}
      </div>

      {/* Salary Allocation Benchmark */}
      {currentMonthIncome > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Proposition de répartition de vos revenus ({formatXAF(currentMonthIncome, hide)})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Modèle équilibré 50 / 30 / 20 adapté à votre revenu mensuel réel :
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">50 % — Besoins essentiels</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatXAF(Math.round(currentMonthIncome * 0.5), hide)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Logement, nourriture, transport, santé</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">30 % — Envies & vie personnelle</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatXAF(Math.round(currentMonthIncome * 0.3), hide)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Loisirs, sorties, achats personnels</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">20 % — Épargne & objectifs</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {formatXAF(Math.round(currentMonthIncome * 0.2), hide)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Fonds d’urgence et projets à long terme</div>
            </div>
          </div>
        </div>
      )}

      {/* Realistic Monthly Budget Proposals */}
      {suggestedBudgets.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Budgets mensuels réalistes suggérés
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Calculés d’après votre moyenne des 3 derniers mois avec un objectif d’optimisation de 10 %.
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {suggestedBudgets.map((item) => (
              <div key={item.category.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    {item.category.name}
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    Moyenne actuelle : {formatXAF(item.monthlyAvg)} · Plafond conseillé :{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {formatXAF(item.recommendedLimit)}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    saveBudget({
                      categoryId: item.category.id,
                      monthlyLimit: item.recommendedLimit,
                      alertThresholdPercent: 80,
                    })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {item.hasBudget ? 'Appliquer ce plafond' : 'Créer ce budget'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
