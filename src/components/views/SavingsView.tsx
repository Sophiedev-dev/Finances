import React, { useMemo, useState } from 'react';
import { PiggyBank, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { addExact, subtractExact } from '../../utils/financeCalculations';
import { formatDateFR, formatPercent, formatXAF, getCurrentMonthISO, getTodayISO } from '../../utils/formatters';

export const SavingsView: React.FC = () => {
  const { dataset, saveSavingsOperation, deleteSavingsOperation, updateSettings, notify } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  const [targetInput, setTargetInput] = useState(
    dataset.settings.monthlySavingsTarget > 0 ? String(dataset.settings.monthlySavingsTarget) : ''
  );

  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [goalId, setGoalId] = useState('');
  const [note, setNote] = useState('');

  const currentMonth = getCurrentMonthISO();

  const summary = useMemo(() => {
    const monthlySaved = dataset.savingsOperations
      .filter((s) => s.date.startsWith(currentMonth))
      .reduce((sum, s) => addExact(sum, s.amount), 0);

    const target = dataset.settings.monthlySavingsTarget || 0;
    const remaining = Math.max(0, subtractExact(target, monthlySaved));
    const surplus = monthlySaved > target && target > 0 ? subtractExact(monthlySaved, target) : 0;
    const rate = target > 0 ? (monthlySaved / target) * 100 : 0;
    const totalAllTime = dataset.savingsOperations.reduce((sum, s) => addExact(sum, s.amount), 0);

    return { target, monthlySaved, remaining, surplus, rate, totalAllTime };
  }, [dataset.savingsOperations, dataset.settings.monthlySavingsTarget, currentMonth]);

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(targetInput);
    if (!Number.isFinite(val) || val < 0) {
      notify('Veuillez saisir un objectif mensuel valide en XAF.', 'error');
      return;
    }
    await updateSettings({ monthlySavingsTarget: val });
    notify('Objectif d’épargne mensuel enregistré.');
  };

  const handleAddOperation = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveSavingsOperation({
      amount: Number(amount),
      date,
      fromAccountId: fromAccountId || null,
      toAccountId: toAccountId || null,
      goalId: goalId || null,
      note,
    });
    if (ok) {
      setAmount('');
      setNote('');
      setGoalId('');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Objectif mensuel prévu</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatXAF(summary.target, hide)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Réellement épargné ce mois</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {formatXAF(summary.monthlySaved, hide)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {summary.surplus > 0 ? 'Dépassement positif' : 'Écart restant ce mois'}
          </span>
          <p
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              summary.remaining === 0 && summary.target > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {summary.surplus > 0 ? `+${formatXAF(summary.surplus, hide)}` : formatXAF(summary.remaining, hide)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Taux de réalisation</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatPercent(summary.rate)}
          </p>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Total cumulé : {formatXAF(summary.totalAllTime, hide)}
          </span>
        </div>
      </div>

      {/* Progress Bar + Monthly Target Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Définir votre objectif d’épargne mensuel
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Une somme épargnée est enregistrée comme un transfert vers votre épargne et non comme une dépense.
            </p>
          </div>
          <form onSubmit={handleSaveTarget} className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              step="any"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="Ex : 30000"
              className="w-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
            >
              Enregistrer
            </button>
          </form>
        </div>

        {summary.target > 0 && (
          <div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  summary.rate >= 100 ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
                style={{ width: `${Math.min(100, Math.round(summary.rate))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Log Manual Savings Operation */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-4">
          <PiggyBank className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Enregistrer une opération d’épargne
          </h2>
        </div>

        <form onSubmit={handleAddOperation} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Montant épargné (XAF) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Ex : 25000"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Compte source (optionnel)
            </label>
            <select
              value={fromAccountId}
              onChange={(e) => setFromAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Non rattaché</option>
              {dataset.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Compte d’épargne cible
            </label>
            <select
              value={toAccountId}
              onChange={(e) => setToAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Réserve générale</option>
              {dataset.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Affecter à un objectif
            </label>
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Épargne libre</option>
              {dataset.savingsGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex : Épargne salaire"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-6">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Enregistrer l’épargne
            </button>
          </div>
        </form>
      </div>

      {/* Savings History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Historique des opérations d’épargne
          </h3>
        </div>
        {dataset.savingsOperations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Aucune opération d’épargne enregistrée.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Affectation / Comptes</th>
                  <th className="px-4 py-3 font-medium text-right">Montant</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dataset.savingsOperations.map((op) => {
                  const goal = op.goalId ? dataset.savingsGoals.find((g) => g.id === op.goalId) : null;
                  const fromAcc = op.fromAccountId ? dataset.accounts.find((a) => a.id === op.fromAccountId) : null;
                  const toAcc = op.toAccountId ? dataset.accounts.find((a) => a.id === op.toAccountId) : null;
                  return (
                    <tr key={op.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatDateFR(op.date)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {goal ? `Objectif : ${goal.name}` : 'Épargne personnelle'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {[
                            fromAcc && toAcc ? `${fromAcc.name} → ${toAcc.name}` : toAcc?.name,
                            op.note,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Transfert vers épargne'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                        {formatXAF(op.amount, hide)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteSavingsOperation(op.id)}
                          aria-label="Supprimer"
                          className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
