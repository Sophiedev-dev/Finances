import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit2, Plus, Target, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { SavingsGoal } from '../../types/finance';
import { addExact, computeGoalProgress, subtractExact } from '../../utils/financeCalculations';
import { formatDateFR, formatPercent, formatXAF, getCurrentMonthISO, getTodayISO } from '../../utils/formatters';

export const GoalsView: React.FC = () => {
  const { dataset, saveSavingsGoal, deleteSavingsGoal } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [initialSavedAmount, setInitialSavedAmount] = useState('0');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [deadline, setDeadline] = useState('');
  const [note, setNote] = useState('');

  // Estimate monthly savings capacity from real data
  const estimatedMonthlyCapacity = useMemo(() => {
    const curMonth = getCurrentMonthISO();
    const monthInc =
      dataset.incomes
        .filter((i) => i.date.startsWith(curMonth))
        .reduce((s, i) => addExact(s, i.amount), 0) ||
      dataset.settings.monthlySalaryReference ||
      0;
    const monthExp = dataset.expenses
      .filter((e) => e.date.startsWith(curMonth))
      .reduce((s, e) => addExact(s, e.amount), 0);
    const surplus = subtractExact(monthInc, monthExp);
    return Math.max(dataset.settings.monthlySavingsTarget || 0, surplus > 0 ? surplus : 0);
  }, [dataset]);

  const goalsWithProgress = useMemo(
    () =>
      dataset.savingsGoals.map((g) =>
        computeGoalProgress(g, dataset.savingsOperations, estimatedMonthlyCapacity)
      ),
    [dataset.savingsGoals, dataset.savingsOperations, estimatedMonthlyCapacity]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTargetAmount('');
    setInitialSavedAmount('0');
    setStartDate(getTodayISO());
    setDeadline('');
    setNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveSavingsGoal({
      id: editingId ?? undefined,
      name,
      targetAmount: Number(targetAmount),
      initialSavedAmount: Number(initialSavedAmount) || 0,
      startDate,
      deadline,
      note,
    });
    if (ok) resetForm();
  };

  const handleEdit = (goal: SavingsGoal) => {
    setEditingId(goal.id);
    setName(goal.name);
    setTargetAmount(String(goal.targetAmount));
    setInitialSavedAmount(String(goal.initialSavedAmount));
    setStartDate(goal.startDate);
    setDeadline(goal.deadline);
    setNote(goal.note || '');
  };

  return (
    <div className="space-y-6">
      {/* Add / Edit Goal Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {editingId ? 'Modifier un objectif financier' : 'Nouvel objectif financier à long terme'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Nom de l’objectif *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex : Acheter un ordinateur, Fonds d’urgence..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Montant total souhaité (XAF) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="Ex : 600000"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Déjà économisé (XAF)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={initialSavedAmount}
              onChange={(e) => setInitialSavedAmount(e.target.value)}
              placeholder="Ex : 100000"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date de début *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date limite souhaitée *
            </label>
            <input
              type="date"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Note facultative
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Détails sur ce projet..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="lg:col-span-2 flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Mettre à jour' : 'Créer l’objectif'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Annuler
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Goals Grid */}
      {goalsWithProgress.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Aucun objectif financier créé pour le moment. Vous pouvez affecter vos opérations d’épargne à un objectif depuis l’onglet « Mon épargne ».
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goalsWithProgress.map((item) => (
            <div
              key={item.goal.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {item.goal.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Du {formatDateFR(item.goal.startDate)} au {formatDateFR(item.goal.deadline)} · {item.remainingMonths}{' '}
                      mois restant(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(item.goal)}
                      aria-label="Modifier"
                      className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavingsGoal(item.goal.id)}
                      aria-label="Supprimer"
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-xs mb-1.5 font-mono tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">
                      Épargné : <strong>{formatXAF(item.totalSaved, hide)}</strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Cible : {formatXAF(item.goal.targetAmount, hide)} ({formatPercent(item.percentComplete)})
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.percentComplete >= 100 ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.round(item.percentComplete))}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Reste à économiser</span>
                    <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                      {formatXAF(item.remainingAmount, hide)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Épargne requise / mois</span>
                    <p className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400 mt-0.5">
                      {formatXAF(item.requiredMonthlySavings, hide)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Feasibility Diagnostic */}
              {item.remainingAmount === 0 ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Objectif atteint !</span>
                </div>
              ) : !item.isFeasible ? (
                <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>Délai ambitieux :</strong> l’effort mensuel requis ({formatXAF(item.requiredMonthlySavings, hide)}) dépasse votre capacité d’épargne mensuelle actuelle ({formatXAF(estimatedMonthlyCapacity, hide)}).
                    {item.suggestedDeadlineISO && (
                      <span> Échéance réaliste suggérée : <strong>{formatDateFR(item.suggestedDeadlineISO)}</strong>.</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Objectif réalisable compte tenu de vos revenus et dépenses actuels.</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
